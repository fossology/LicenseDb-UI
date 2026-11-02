// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);

async function loadRoute(token, calls) {
  const source = await readFile(
    new URL("../app/api/obligations/route.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  class ApiError extends Error {}
  runInNewContext(outputText, {
    exports,
    URLSearchParams,
    process: {
      env: {
        LICENSEDB_API_URL: "https://backend.example/api/v1",
        NEXTAUTH_SECRET: "test",
      },
    },
    require(name) {
      if (name === "next-auth/jwt") return { getToken: async () => token };
      if (name === "next/server")
        return {
          NextResponse: { json: (body, options) => ({ body, ...options }) },
        };
      if (name === "@/lib/api")
        return {
          ApiError,
          fetchJson: async (url, options) => {
            calls.push({ url, options });
            return {
              data: [],
              paginationmeta: { resource_count: 0, page: 1, limit: 15 },
            };
          },
        };
      return require(name);
    },
  });
  return exports;
}

test("obligation requests forward the server-side token for both authentication modes", async () => {
  for (const token of [
    {
      authMode: "credentials",
      backendTokens: { accessToken: "credentials-token" },
    },
    { authMode: "oauth", oauthIdToken: "oauth-token" },
  ]) {
    const calls = [];
    const route = await loadRoute(token, calls);
    await route.GET({
      nextUrl: new URL("https://frontend.example/api/obligations"),
    });
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].options.headers.Authorization,
      `Bearer ${token.oauthIdToken ?? token.backendTokens.accessToken}`,
    );
  }
});

test("obligation requests reject missing authentication without contacting the backend", async () => {
  const calls = [];
  const route = await loadRoute(null, calls);
  const response = await route.GET({
    nextUrl: new URL("https://frontend.example/api/obligations"),
  });
  assert.equal(response.status, 401);
  assert.equal(calls.length, 0);
});
