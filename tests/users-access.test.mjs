// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

test("proxy checks session roles for protected routes without a backend request", async () => {
  const source = await readFile(
    new URL("../proxy.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  let token = {
    sub: "credentials:1",
    authMode: "credentials",
    authProvider: "backend",
    role: "USER",
  };
  let mode = "credentials";
  class MockResponse extends Response {}
  const exports = {};
  const require = createRequire(import.meta.url);
  runInNewContext(outputText, {
    exports,
    console,
    fetch: () => {
      throw new Error("Proxy must not fetch");
    },
    require(name) {
      if (name === "next-intl/middleware")
        return { __esModule: true, default: () => () => new MockResponse() };
      if (name === "next-auth/jwt") return { getToken: async () => token };
      if (name === "next/server") return { NextResponse: MockResponse };
      if (name === "@/i18n/routing") return { routing: {} };
      if (name === "@/lib/auth-configuration")
        return {
          getAuthConfiguration: () => ({ configured: true, mode }),
          getAuthProviderKey: () => "backend",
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
  const request = (path) => ({ nextUrl: { pathname: path }, method: "GET" });
  const denied = await exports.default(request("/de/users"));
  assert.equal(denied.status, 403);
  assert.match(await denied.text(), /Kein Zugriff/);
  assert.equal(
    (await exports.default(request("/en/users/details"))).status,
    403,
  );
  assert.equal((await exports.default(request("/en/users-other"))).status, 200);
  assert.equal((await exports.default(request("/en"))).status, 200);
  for (const role of ["ADMIN", "SUPER_ADMIN"]) {
    token.role = role;
    assert.equal((await exports.default(request("/en/users/"))).status, 200);
  }
  delete token.role;
  assert.equal((await exports.default(request("/en/users"))).status, 403);
  mode = "oauth";
  token = {
    sub: "oauth:1",
    authMode: "oauth",
    authProvider: "backend",
    role: "ADMIN",
  };
  assert.equal((await exports.default(request("/en/users"))).status, 200);
  token.role = "USER";
  assert.equal((await exports.default(request("/en/users"))).status, 403);
  token = null;
  assert.equal((await exports.default(request("/en/users"))).status, 200);
});
