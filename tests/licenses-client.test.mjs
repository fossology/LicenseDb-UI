// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next-auth/react") {
      return {
        url: "data:text/javascript,export const getSession = async () => globalThis.licenseTestSession",
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/"))
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    return nextResolve(specifier, context);
  },
});

const {
  getLicenses,
  getLicense,
  getLicensePreviews,
  getObligationPreviews,
  saveLicense,
  deactivateLicense,
  getSimilarLicenses,
  importLicenses,
} = await import("../lib/licenses-client.ts");
const baseUrl = "https://backend.example/api/v1";
const session = { user: { id: "1" }, backendAccessToken: "refreshed-token" };

function mockFetch(t, handler) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.licenseTestSession = session;
  t.after(() => {
    delete globalThis.licenseTestSession;
  });
}

test("license search and pagination use authenticated backend parameters", async (t) => {
  let call;
  mockFetch(t, async (url, options) => {
    call = { url: new URL(url), options };
    return Response.json({
      data: [{ id: "1", spdx_id: "MIT", shortname: "MIT", risk: 2 }],
      paginationmeta: { resource_count: 21 },
    });
  });
  const result = await getLicenses(baseUrl, {
    page: 2,
    limit: 20,
    search: "MIT",
    sortOrder: "desc",
  });
  assert.equal(call.url.pathname, "/api/v1/licenses");
  assert.equal(call.url.searchParams.get("page"), "2");
  assert.equal(call.url.searchParams.get("search"), "MIT");
  assert.equal(call.url.searchParams.get("active"), "true");
  assert.equal(call.url.searchParams.get("order_by"), "desc");
  assert.equal(
    new Headers(call.options.headers).get("authorization"),
    "Bearer refreshed-token",
  );
  assert.equal(call.options.redirect, "error");
  assert.equal(result.pagination.totalPages, 2);
  assert.equal(result.data[0].spdxId, "MIT");
});

test("deactivation patches only the active flag while preserving external references", async (t) => {
  let call;
  mockFetch(t, async (url, options) => {
    call = { url, options };
    return Response.json({ data: [{ id: "id/1", active: false }] });
  });
  await deactivateLicense(baseUrl, "id/1");
  assert.equal(call.url, `${baseUrl}/licenses/id%2F1`);
  assert.equal(call.options.method, "PATCH");
  assert.equal(
    new Headers(call.options.headers).get("authorization"),
    "Bearer refreshed-token",
  );
  assert.deepEqual(JSON.parse(call.options.body), {
    active: false,
    external_ref: {},
  });
});

test("deactivation rejects failures and responses that do not confirm the requested record", async (t) => {
  let response = Response.json({ data: [{ id: "1", active: true }] });
  mockFetch(t, async () => response);
  await assert.rejects(
    deactivateLicense(baseUrl, "1"),
    /could not be confirmed/,
  );
  response = Response.json({ data: [{ id: "2", active: false }] });
  await assert.rejects(
    deactivateLicense(baseUrl, "1"),
    /could not be confirmed/,
  );
  response = Response.json({ error: "Forbidden" }, { status: 403 });
  await assert.rejects(deactivateLicense(baseUrl, "1"));
});

test("empty lists are accepted but missing pagination is reported", async (t) => {
  let response = { data: null, paginationmeta: { resource_count: 0 } };
  mockFetch(t, async () => Response.json(response));
  const query = { page: 1, limit: 20, search: "", sortOrder: "asc" };
  assert.deepEqual((await getLicenses(baseUrl, query)).data, []);
  response = { data: [] };
  await assert.rejects(
    getLicenses(baseUrl, query),
    /Invalid license list response/,
  );
});

test("detail and save requests target the selected backend record", async (t) => {
  const calls = [];
  mockFetch(t, async (url, options) => {
    calls.push({ url, options });
    return Response.json({
      data: [
        { id: "id/1", shortname: "MIT", obligation_ids: [], external_ref: {} },
      ],
    });
  });
  assert.equal((await getLicense(baseUrl, "id/1")).id, "id/1");
  await saveLicense(baseUrl, "id/1", {
    shortname: "MIT",
    fullname: "MIT",
    spdx_id: "MIT",
    text: "text",
    risk: 2,
    url: "",
    notes: "",
    OSIapproved: true,
    copyleft: false,
    active: true,
    text_updatable: true,
    source: "custom",
    external_ref: { license_suffix: "example" },
    obligation_ids: ["obligation-id"],
  });
  assert.equal(calls[0].url, `${baseUrl}/licenses/id%2F1`);
  assert.equal(calls[1].options.method, "PATCH");
  assert.equal(JSON.parse(calls[1].options.body).shortname, "MIT");
  assert.deepEqual(JSON.parse(calls[1].options.body).external_ref, {
    license_suffix: "example",
  });
  assert.deepEqual(JSON.parse(calls[1].options.body).obligation_ids, [
    "obligation-id",
  ]);
});

test("preview requests use lightweight endpoints and reject malformed responses", async (t) => {
  let response = { licenses: [{ id: "l1", shortname: "MIT" }] };
  mockFetch(t, async (url) => {
    assert.match(url, /\/(licenses|obligations)\/preview\?active=true$/);
    return Response.json(response);
  });

  assert.deepEqual(await getLicensePreviews(baseUrl), response.licenses);
  response = { data: [{ id: "o1", type: "OBLIGATION", topic: "Notice" }] };
  assert.deepEqual(await getObligationPreviews(baseUrl), response.data);
  response = { data: [{ id: "o1" }] };
  await assert.rejects(
    getObligationPreviews(baseUrl),
    /Invalid obligation preview/,
  );
});

test("license detail rejects missing mapping data rather than risking an incomplete edit", async (t) => {
  mockFetch(t, async () =>
    Response.json({ data: [{ id: "1", shortname: "MIT" }] }),
  );
  await assert.rejects(
    getLicense(baseUrl, "1"),
    /missing obligation or external reference/,
  );
});

test("imports require overwrite consent and forward a backend multipart file", async (t) => {
  let call;
  mockFetch(t, async (url, options) => {
    call = { url, options };
    return Response.json({ data: [{ status: 201 }] });
  });
  const input = [
    {
      id: "f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
      notes: "Updated notes",
      active: false,
    },
  ];
  await assert.rejects(importLicenses(baseUrl, input, false), /overwrite/);
  assert.equal(call, undefined);
  const result = await importLicenses(baseUrl, input, true);
  assert.equal(call.url, `${baseUrl}/licenses/import`);
  assert.equal(call.options.method, "POST");
  assert.deepEqual(
    JSON.parse(await call.options.body.get("file").text()),
    input,
  );
  assert.equal(result[0].status, 201);
});

test("license requests reject missing sessions and invalid similarity responses", async (t) => {
  mockFetch(t, async () =>
    Response.json({ data: [{ id: "1", shortname: "MIT", similarity: 2 }] }),
  );
  await assert.rejects(
    getSimilarLicenses(baseUrl, "text", new AbortController().signal),
    /Invalid similarity/,
  );
  globalThis.licenseTestSession = null;
  await assert.rejects(
    getLicenses(baseUrl, { page: 1, limit: 20, search: "", sortOrder: "asc" }),
    /authenticated session/,
  );
});
