// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { checkUsersAccess } from "../lib/users-access.ts";

test("users access check uses the backend authorization response", async (context) => {
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 403 }),
  );
  assert.equal(
    await checkUsersAccess("https://backend.example/api/", "token"),
    403,
  );
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(
    url,
    "https://backend.example/api/users?active=true&page=1&limit=1",
  );
  assert.equal(options.headers.Authorization, "Bearer token");
  assert.equal(options.redirect, "error");
  assert.equal(options.cache, "no-store");
});

test("proxy returns localized HTTP 403 only for backend-denied users", async () => {
  const source = await readFile(
    new URL("../proxy.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  let status = 403;
  let calls = 0;
  let mode = "credentials";
  let token = {
    sub: "credentials:1",
    authMode: "credentials",
    authProvider: "https://backend.example/api",
    backendTokens: { accessToken: "token", expiresAt: Date.now() + 120000 },
  };
  class MockResponse extends Response {}
  const exports = {};
  const require = createRequire(import.meta.url);
  runInNewContext(outputText, {
    exports,
    process: { env: { LICENSEDB_API_URL: "https://backend.example/api" } },
    console,
    require(name) {
      if (name === "next-intl/middleware")
        return { __esModule: true, default: () => () => new MockResponse() };
      if (name === "next-auth/jwt") return { getToken: async () => token };
      if (name === "next/server") return { NextResponse: MockResponse };
      if (name === "@/i18n/routing") return { routing: {} };
      if (name === "@/lib/auth-configuration")
        return {
          getAuthConfiguration: () => ({
            configured: true,
            mode,
          }),
          getAuthProviderKey: () => "https://backend.example/api",
        };
      if (name === "@/lib/users-access")
        return {
          checkUsersAccess: async (url, accessToken) => {
            calls++;
            assert.equal(url, "https://backend.example/api");
            assert.equal(accessToken, "token");
            if (status === 0) throw new Error("Backend unavailable");
            return status;
          },
        };
      if (name === "@/messages/en.json")
        return {
          __esModule: true,
          default: { UsersPage: { forbidden: "No access" } },
        };
      if (name === "@/messages/de.json")
        return {
          __esModule: true,
          default: { UsersPage: { forbidden: "Kein Zugriff" } },
        };
      return require(name);
    },
  });
  const request = (path) => ({
    nextUrl: { pathname: path },
    method: "GET",
  });
  const denied = await exports.default(request("/de/users"));
  assert.equal(denied.status, 403);
  assert.match(await denied.text(), /Kein Zugriff/);
  assert.equal((await exports.default(request("/en"))).status, 200);
  assert.equal(calls, 1);
  status = 200;
  assert.equal((await exports.default(request("/en/users"))).status, 200);
  status = 0;
  assert.equal((await exports.default(request("/en/users"))).status, 503);
  mode = "oauth";
  token = {
    sub: "oauth:1",
    authMode: "oauth",
    authProvider: "https://backend.example/api",
    oauthIdToken: "token",
  };
  status = 403;
  assert.equal((await exports.default(request("/en/users"))).status, 403);
  token = null;
  assert.equal((await exports.default(request("/en/users"))).status, 200);
});
