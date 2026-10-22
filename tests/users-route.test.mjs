// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

globalThis.usersRouteTest = {};
registerHooks({
  resolve(specifier, context, nextResolve) {
    const mocks = {
      "@/lib/auth":
        "export const isAuthConfigured = () => globalThis.usersRouteTest.configured",
      "@/lib/server-session":
        "export const getBackendSession = async () => globalThis.usersRouteTest.session",
      "@/lib/users":
        "export const createUser = (...args) => globalThis.usersRouteTest.createUser(...args)",
    };
    if (specifier in mocks) {
      return {
        url: `data:text/javascript,${encodeURIComponent(mocks[specifier])}`,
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
const { POST } = await import("../app/api/users/route.ts");
const { ApiError } = await import("../lib/api.ts");
const validUser = {
  user_name: "alice",
  display_name: "Alice",
  user_email: "alice@example.com",
  user_level: "USER",
  user_password: "password",
};

test("user creation checks origin, session and input before calling backend", async (context) => {
  context.mock.property(process, "env", {
    ...process.env,
    NEXTAUTH_URL: "https://frontend.example",
    LICENSEDB_API_URL: "https://backend.example/api",
  });
  let calls = 0;
  Object.assign(globalThis.usersRouteTest, {
    configured: true,
    session: { user: { id: "alice" }, backendAccessToken: "secret" },
    createUser: async () => {
      calls++;
    },
  });
  const request = (body, origin = "https://frontend.example") =>
    new Request("https://frontend.example/api/users", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  assert.equal(
    (await POST(request(validUser, "https://other.example"))).status,
    403,
  );
  globalThis.usersRouteTest.session = null;
  assert.equal((await POST(request(validUser))).status, 401);
  globalThis.usersRouteTest.session = {
    user: { id: "alice" },
    backendAccessToken: "secret",
  };
  assert.equal(
    (await POST(request({ ...validUser, user_level: "ROOT" }))).status,
    400,
  );
  assert.equal(calls, 0);
  const response = await POST(request(validUser));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { created: true });
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(calls, 1);

  globalThis.usersRouteTest.session.backendAccessToken = undefined;
  const errorLog = context.mock.method(console, "error", () => {});
  assert.equal((await POST(request(validUser))).status, 503);
  assert.equal(calls, 1);
  globalThis.usersRouteTest.session.backendAccessToken = "secret";
  globalThis.usersRouteTest.createUser = async () => {
    throw new ApiError(403, "Forbidden");
  };
  const denied = await POST(request(validUser));
  assert.equal(denied.status, 403);
  assert.deepEqual(await denied.json(), { error: "Unable to create user" });
  assert.equal(errorLog.mock.callCount(), 2);
});
