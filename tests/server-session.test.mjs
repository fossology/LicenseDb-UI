// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

globalThis.backendSessionTest = {};
registerHooks({
  resolve(specifier, context, nextResolve) {
    const mocks = {
      "server-only": "export {}",
      "next-auth":
        "export const getServerSession = async (options) => options.callbacks.session(globalThis.backendSessionTest.params)",
      "@/lib/auth":
        "export const isAuthConfigured = () => globalThis.backendSessionTest.configured; export const getAuthOptions = () => ({ callbacks: { session: ({session}) => session } })",
    };
    if (specifier in mocks) {
      return {
        url: `data:text/javascript,${encodeURIComponent(mocks[specifier])}`,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});
const { getBackendSession } = await import("../lib/server-session.ts");

test("server session selects each auth mode's token without changing browser session callback", async () => {
  globalThis.backendSessionTest.configured = false;
  assert.equal(await getBackendSession(), null);
  globalThis.backendSessionTest.configured = true;
  for (const [authMode, expected] of [
    ["credentials", "backend"],
    ["oauth", "oauth"],
  ]) {
    globalThis.backendSessionTest.params = {
      session: { user: { name: "Alice" } },
      token: {
        sub: "alice",
        authMode,
        backendTokens: { accessToken: "backend" },
        oauthIdToken: "oauth",
      },
    };
    const session = await getBackendSession();
    assert.equal(session.user.id, "alice");
    assert.equal(session.backendAccessToken, expected);
  }
});
