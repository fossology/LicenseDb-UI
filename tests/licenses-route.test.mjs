// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { selectLicenses } from "../lib/license-search.ts";
import { validateLicenses } from "../lib/license-transfer.ts";

const require = createRequire(import.meta.url);

async function loadRoute(
  fetchJson,
  token,
  path = "../app/api/licenses/route.ts",
) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    URLSearchParams,
    FormData,
    Blob,
    Number,
    console,
    process: { env: { LICENSEDB_API_URL: "https://backend.example" } },
    require(name) {
      if (name === "next-auth/jwt") return { getToken: async () => token };
      if (name === "next/server") return { NextResponse: Response };
      if (name === "@/lib/api")
        return { ApiError: class extends Error {}, fetchJson };
      if (name === "@/lib/license-search") return { selectLicenses };
      if (name === "@/lib/license-transfer") return { validateLicenses };
      return require(name);
    },
  });
  return exports;
}

function request(query) {
  return { nextUrl: new URL(`https://frontend.example/api/licenses?${query}`) };
}

test("forwards name ordering using the backend's order_by parameter", async () => {
  const calls = [];
  const route = await loadRoute(
    async (url, options) => {
      calls.push({ url: new URL(url), options });
      return { data: [], paginationmeta: { resource_count: 0 } };
    },
    { authMode: "oauth", oauthIdToken: "oauth-token" },
  );
  const response = await route.GET(request("sortBy=shortname&sortOrder=desc"));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url.searchParams.get("order_by"), "desc");
  assert.equal(calls[0].options.headers.Authorization, "Bearer oauth-token");
});

test("risk filtering includes records from every backend page before pagination", async () => {
  const calls = [];
  const route = await loadRoute(
    async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      calls.push(page);
      return {
        data:
          page === 1
            ? Array.from({ length: 100 }, (_, id) => ({
                id: String(id),
                risk: 2,
              }))
            : [{ id: "last", risk: 5 }],
        paginationmeta: { resource_count: 101 },
      };
    },
    { backendTokens: { accessToken: "token" } },
  );
  const response = await route.GET(request("risk=5&page=1&limit=15"));
  const body = await response.json();
  assert.deepEqual(calls, [1, 2]);
  assert.equal(body.pagination.resourceCount, 1);
  assert.equal(body.data[0].id, "last");
});

test("rejects malformed queries and unauthenticated requests", async () => {
  const route = await loadRoute(
    async () => {
      throw new Error("unexpected request");
    },
    { backendTokens: { accessToken: "token" } },
  );
  assert.equal((await route.GET(request("page=0"))).status, 400);
  const anonymous = await loadRoute(async () => {
    throw new Error("unexpected request");
  }, null);
  assert.equal((await anonymous.GET(request(""))).status, 401);
});

test("forwards similarity text and backend results", async () => {
  let call;
  const route = await loadRoute(
    async (url, options) => {
      call = { url, options };
      return { data: [{ id: "1", shortname: "MIT", similarity: 0.9 }] };
    },
    { backendTokens: { accessToken: "token" } },
    "../app/api/licenses/similarity/route.ts",
  );
  const response = await route.POST({
    json: async () => ({ text: "license text" }),
  });
  assert.equal(response.status, 200);
  assert.equal(call.url, "https://backend.example/licenses/similarity");
  assert.equal(call.options.headers.Authorization, "Bearer token");
  assert.deepEqual(JSON.parse(call.options.body), { text: "license text" });
  assert.equal((await response.json()).data[0].similarity, 0.9);
});

test("similarity rejects invalid requests and backend results", async () => {
  const route = await loadRoute(
    async () => ({ data: [{ id: "1", shortname: "MIT", similarity: 2 }] }),
    { authMode: "oauth", oauthIdToken: "token" },
    "../app/api/licenses/similarity/route.ts",
  );
  assert.equal(
    (await route.POST({ json: async () => ({ text: "" }) })).status,
    400,
  );
  assert.equal(
    (await route.POST({ json: async () => ({ text: "text" }) })).status,
    502,
  );
});

test("transfer requires explicit overwrite consent and forwards native multipart JSON", async () => {
  const calls = [];
  const route = await loadRoute(
    async (url, options) => {
      calls.push({ url, options });
      return { data: [{ status: 200, shortname: "MIT" }] };
    },
    { authMode: "oauth", oauthIdToken: "token" },
    "../app/api/licenses/transfer/route.ts",
  );
  const licenses = [
    {
      id: "f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
      shortname: "MIT",
      text: "text",
      obligation_ids: ["f81d4fae-7dec-11d0-a765-00a0c91e6bf6"],
    },
  ];
  const req = (allowOverwrite) => ({
    json: async () => ({ licenses, allowOverwrite }),
  });
  assert.equal((await route.POST(req(false))).status, 400);
  assert.equal(calls.length, 0);
  const response = await route.POST(req(true));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "https://backend.example/licenses/import");
  assert.equal(calls[0].options.headers.Authorization, "Bearer token");
  assert.deepEqual(
    JSON.parse(await calls[0].options.body.get("file").text()),
    licenses,
  );
  assert.equal((await response.json()).data[0].status, 200);
});

test("transfer export preserves inactive records and reports incomplete import results", async () => {
  const route = await loadRoute(
    async (url) =>
      url.endsWith("/export")
        ? [{ shortname: "MIT", active: false, obligation_ids: ["id"] }]
        : { data: [] },
    { backendTokens: { accessToken: "token" } },
    "../app/api/licenses/transfer/route.ts",
  );
  const exported = await route.GET({});
  assert.equal((await exported.json())[0].active, false);
  const imported = await route.POST({
    json: async () => ({
      licenses: [{ shortname: "MIT", text: "text" }],
      allowOverwrite: false,
    }),
  });
  assert.equal(imported.status, 502);
});

test("transfer rejects anonymous requests and invalid records without calling the backend", async () => {
  const noCall = async () => {
    throw new Error("backend should not be called");
  };
  const anonymous = await loadRoute(
    noCall,
    null,
    "../app/api/licenses/transfer/route.ts",
  );
  assert.equal((await anonymous.GET({})).status, 401);
  const route = await loadRoute(
    noCall,
    { backendTokens: { accessToken: "token" } },
    "../app/api/licenses/transfer/route.ts",
  );
  const response = await route.POST({
    json: async () => ({
      licenses: [
        { shortname: "MIT", text: "ok" },
        { shortname: "", text: "bad" },
      ],
      allowOverwrite: true,
    }),
  });
  assert.equal(response.status, 400);
});
