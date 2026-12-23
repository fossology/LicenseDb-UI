// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next-auth/react") {
      return {
        url: "data:text/javascript,export const getSession = async () => globalThis.auditClientSession",
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    }
    return nextResolve(specifier, context);
  },
});

const { getAuditChanges, getAuditPage } =
  await import("../lib/audits-client.ts");

test("changelog client requests the audit ID and maps old and updated values", async (context) => {
  globalThis.auditClientSession = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  const requests = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, options });
    return Response.json({
      data: [
        {
          id: "change-1",
          field: "UserName",
          old_value: "",
          updated_value: "alice",
          audit_id: "audit-123",
        },
      ],
    });
  });
  const result = await getAuditChanges(
    "https://backend.example/api/",
    "audit-123",
    new AbortController().signal,
  );
  assert.deepEqual(result, [
    { fieldName: "UserName", fieldValueOld: "", fieldValueNew: "alice" },
  ]);
  assert.equal(
    requests[0].url,
    "https://backend.example/api/audits/audit-123/changes",
  );
  assert.equal(
    new Headers(requests[0].options.headers).get("authorization"),
    "Bearer secret",
  );
  assert.equal(requests[0].options.cache, "no-store");
  assert.equal(requests[0].options.redirect, "error");
});

test("changelog client handles empty, malformed, unauthorized, and cancelled requests", async (context) => {
  const signal = new AbortController().signal;
  globalThis.auditClientSession = null;
  await assert.rejects(
    getAuditChanges("https://backend.example", "audit-123", signal),
    /authenticated session/,
  );
  globalThis.auditClientSession = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [] }),
  );
  assert.deepEqual(
    await getAuditChanges("https://backend.example", "audit-123", signal),
    [],
  );
  fetchMock.mock.mockImplementation(async () =>
    Response.json({ error: "No audit entry with given ID" }, { status: 404 }),
  );
  assert.deepEqual(
    await getAuditChanges("https://backend.example", "audit-123", signal),
    [],
  );
  fetchMock.mock.mockImplementation(async () => Response.json({ data: null }));
  await assert.rejects(
    getAuditChanges("https://backend.example", "audit-123", signal),
    /Invalid changelog response/,
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    getAuditChanges("https://backend.example", "audit-123", controller.signal),
    { name: "AbortError" },
  );
});

test("audit client fetches and maps an authenticated page", async (context) => {
  globalThis.auditClientSession = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  const requests = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, options });
    return Response.json({
      data: [
        {
          id: "audit-123",
          user: { display_name: "Alice", user_name: "alice" },
          type: "license",
          type_id: "license-123",
          timestamp: "2026-01-01",
        },
        {
          id: "audit-456",
          user: { display_name: "Bob", user_name: "bob" },
          type: "user",
          type_id: "user-123",
          timestamp: "2026-01-02",
        },
      ],
    });
  });
  assert.deepEqual(
    await getAuditPage(
      "https://backend.example/api/",
      2,
      new AbortController().signal,
    ),
    [
      {
        auditId: "audit-123",
        actor: "Alice",
        type: "license",
        entityId: "license-123",
        timestamp: "2026-01-01",
      },
      {
        auditId: "audit-456",
        actor: "Bob",
        type: "user",
        entityId: "user-123",
        timestamp: "2026-01-02",
      },
    ],
  );
  assert.equal(
    requests[0].url,
    "https://backend.example/api/audits?limit=8&page=2",
  );
  assert.equal(
    new Headers(requests[0].options.headers).get("authorization"),
    "Bearer secret",
  );
  assert.equal(requests[0].options.cache, "no-store");
  assert.equal(requests[0].options.redirect, "error");
});

test("audit client sends the selected type to the backend", async (context) => {
  globalThis.auditClientSession = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  const urls = [];
  context.mock.method(globalThis, "fetch", async (url) => {
    urls.push(url);
    return Response.json({ data: [] });
  });
  const signal = new AbortController().signal;
  assert.deepEqual(
    await getAuditPage("https://backend.example", 1, signal, "LICENSE"),
    [],
  );
  await getAuditPage("https://backend.example", 1, signal);
  assert.deepEqual(urls, [
    "https://backend.example/audits?limit=8&page=1&type=LICENSE",
    "https://backend.example/audits?limit=8&page=1",
  ]);
});

test("audit client rejects missing sessions, invalid pages, and malformed responses", async (context) => {
  const signal = new AbortController().signal;
  globalThis.auditClientSession = null;
  await assert.rejects(
    getAuditPage("https://backend.example", 2, signal),
    /authenticated session/,
  );
  await assert.rejects(
    getAuditPage("https://backend.example", 0, signal),
    /Invalid audit page/,
  );
  globalThis.auditClientSession = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: null }),
  );
  await assert.rejects(
    getAuditPage("https://backend.example", 2, signal),
    /Invalid audits response/,
  );
});

test("audit client respects cancellation", async (context) => {
  globalThis.auditClientSession = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  const controller = new AbortController();
  controller.abort();
  const fetchMock = context.mock.method(globalThis, "fetch");
  await assert.rejects(
    getAuditPage("https://backend.example", 2, controller.signal),
    { name: "AbortError" },
  );
  assert.equal(fetchMock.mock.callCount(), 0);
});
