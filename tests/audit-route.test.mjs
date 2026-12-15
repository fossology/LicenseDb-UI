// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const auditId = "f81d4fae-7dec-11d0-a765-00a0c91e6bf6";

async function routeFor(token, calls) {
  const source = await readFile(
    new URL("../app/api/audits/[id]/changes/route.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    Response,
    process: { env: { LICENSEDB_API_URL: "https://backend.example" } },
    require(name) {
      if (name === "next-auth")
        return {
          getServerSession: async (options) =>
            token
              ? options.callbacks.session({
                  session: { user: { id: "user" } },
                  token,
                })
              : null,
        };
      if (name === "@/lib/auth")
        return {
          isAuthConfigured: () => true,
          getAuthOptions: () => ({
            callbacks: { session: async ({ session }) => session },
          }),
        };
      if (name === "@/lib/audit-changes")
        return {
          getAuditChanges: async (...args) => {
            calls.push(args);
            return [];
          },
        };
      if (name === "@/lib/api")
        return { ApiError: class ApiError extends Error {} };
      return require(name);
    },
  });
  return exports.GET;
}

test("audit route authenticates and forwards the correct token for each login mode", async () => {
  for (const [token, expected] of [
    [
      { sub: "user", authMode: "oauth", oauthIdToken: "oauth-token" },
      "oauth-token",
    ],
    [
      {
        sub: "user",
        authMode: "credentials",
        backendTokens: { accessToken: "access-token" },
      },
      "access-token",
    ],
  ]) {
    const calls = [];
    const get = await routeFor(token, calls);
    const response = await get(new Request("http://localhost"), {
      params: Promise.resolve({ id: auditId }),
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(calls, [["https://backend.example", expected, auditId]]);
    assert.deepEqual(await response.json(), { data: [] });
  }
});

test("audit route rejects unauthenticated callers and invalid IDs without a backend request", async () => {
  const calls = [];
  const anonymous = await routeFor(null, calls);
  assert.equal(
    (
      await anonymous(new Request("http://localhost"), {
        params: Promise.resolve({ id: auditId }),
      })
    ).status,
    401,
  );
  const authenticated = await routeFor(
    { sub: "user", backendTokens: { accessToken: "token" } },
    calls,
  );
  assert.equal(
    (
      await authenticated(new Request("http://localhost"), {
        params: Promise.resolve({ id: ".." }),
      })
    ).status,
    400,
  );
  assert.equal(calls.length, 0);
});
