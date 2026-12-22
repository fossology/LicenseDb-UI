// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import {
  createOAuthProvider,
  getAuthConfiguration,
} from "../lib/auth-configuration.ts";
import {
  createOAuthUser,
  getBackendProfile,
  loginWithCredentials,
  refreshBackendTokens,
} from "../lib/backend-auth.ts";

const common = {
  NEXTAUTH_URL: "https://licenses.example.com",
  NEXTAUTH_SECRET: "test-only-secret",
  NODE_ENV: "production",
};
const backend = "https://backend.example.com/api/v1";
const tokenData = {
  access_token: "test-access-token",
  refresh_token: "test-refresh-token",
  expires_at: "2099-01-01T00:00:00Z",
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    }
    if (
      specifier === "./auth-configuration" ||
      specifier === "./backend-auth"
    ) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

test("OAuth exposes only the backend access token in the browser session", async (context) => {
  const env = {
    ...common,
    AUTH_MODE: "oauth",
    OAUTH_CLIENT_ID: "test-client",
    OAUTH_CLIENT_SECRET: "test-client-secret",
    OAUTH_WELL_KNOWN_URL: "https://identity.example.com/discovery",
    LICENSEDB_API_URL: backend,
  };
  const previous = Object.fromEntries(
    Object.keys(env).map((key) => [key, process.env[key]]),
  );
  context.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, env);

  const { getAuthOptions } = await import("../lib/auth.ts");
  const callbacks = getAuthOptions().callbacks;
  const token = await callbacks.jwt({
    token: {},
    user: { id: "user-123", role: "ADMIN" },
    account: {
      provider: "oauth",
      id_token: "test-id-token",
      access_token: "test-provider-access-token",
    },
  });
  assert.equal(token.oauthIdToken, "test-id-token");
  assert.equal(token.role, "ADMIN");
  assert.equal((await callbacks.jwt({ token })).oauthIdToken, "test-id-token");
  const session = await callbacks.session({ session: { user: {} }, token });
  assert.equal(session.user.id, "oauth:user-123");
  assert.equal(session.backendAccessToken, "test-id-token");
  assert.equal(
    JSON.stringify(session).includes("test-provider-access-token"),
    false,
  );
  const credentialsSession = await callbacks.session({
    session: { user: {} },
    token: {
      sub: "credentials:user-123",
      authMode: "credentials",
      backendTokens: {
        accessToken: "backend-token",
        refreshToken: "refresh-secret",
      },
    },
  });
  assert.equal(credentialsSession.backendAccessToken, "backend-token");
  assert.equal(
    JSON.stringify(credentialsSession).includes("refresh-secret"),
    false,
  );

  const missing = await callbacks.jwt({
    token: {},
    user: { id: "user-123" },
    account: { provider: "oauth" },
  });
  assert.equal(missing.oauthIdToken, undefined);
});

test("credentials mode uses backend configuration, not OAuth secrets", () => {
  const config = getAuthConfiguration({
    ...common,
    AUTH_MODE: "credentials",
    LICENSEDB_API_URL: backend,
  });
  assert.equal(config.mode, "credentials");
  assert.equal(config.configured, true);
});

test("OAuth requires discovery and rejects explicit-endpoint-only configuration", () => {
  const env = {
    ...common,
    AUTH_MODE: "oauth",
    OAUTH_CLIENT_ID: "test-client",
    OAUTH_CLIENT_SECRET: "test-client-secret",
    LICENSEDB_API_URL: backend,
  };
  assert.equal(getAuthConfiguration(env).configured, false);
  assert.equal(
    getAuthConfiguration({
      ...env,
      OAUTH_WELL_KNOWN_URL: "https://identity.example.com/discovery",
    }).configured,
    true,
  );
  for (const apiUrl of [undefined, "http://backend.example.com/api/v1"]) {
    assert.equal(
      getAuthConfiguration({
        ...env,
        LICENSEDB_API_URL: apiUrl,
        OAUTH_WELL_KNOWN_URL: "https://identity.example.com/discovery",
      }).configured,
      false,
    );
  }
  assert.equal(
    getAuthConfiguration({
      ...env,
      OAUTH_AUTHORIZATION_URL: "https://identity.example.com/authorize",
      OAUTH_TOKEN_URL: "https://identity.example.com/token",
      OAUTH_USERINFO_URL: "https://identity.example.com/userinfo",
    }).configured,
    false,
  );
  assert.equal(
    getAuthConfiguration({
      ...env,
      OAUTH_WELL_KNOWN_URL: "http://identity.example.com/discovery",
    }).configured,
    false,
  );
});

test("OAuth sign-in provisions the backend user before accepting the session", async (context) => {
  const env = {
    ...common,
    AUTH_MODE: "oauth",
    OAUTH_CLIENT_ID: "test-client",
    OAUTH_CLIENT_SECRET: "test-client-secret",
    OAUTH_WELL_KNOWN_URL: "https://identity.example.com/discovery",
    LICENSEDB_API_URL: backend,
  };
  const previous = Object.fromEntries(
    Object.keys(env).map((key) => [key, process.env[key]]),
  );
  context.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, env);
  let status = 201;
  const fetchMock = context.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/users/profile")
      ? Response.json({ data: [{ id: "1", user_level: "ADMIN" }] })
      : new Response(null, { status }),
  );
  const { getAuthOptions } = await import("../lib/auth.ts");
  const signIn = getAuthOptions().callbacks.signIn;
  const oauthUser = { id: "oauth-user" };
  assert.equal(
    await signIn({
      account: { provider: "oauth", id_token: "test-id-token" },
      user: oauthUser,
    }),
    true,
  );
  assert.equal(oauthUser.role, "ADMIN");
  const jwt = await getAuthOptions().callbacks.jwt({
    token: {},
    user: oauthUser,
    account: { provider: "oauth", id_token: "test-id-token" },
  });
  assert.equal(jwt.role, "ADMIN");
  assert.equal(await signIn({ account: { provider: "oauth" } }), false);
  status = 403;
  assert.equal(
    await signIn({
      account: { provider: "oauth", id_token: "test-id-token" },
      user: oauthUser,
    }),
    false,
  );
  status = 409;
  assert.equal(
    await signIn({
      account: { provider: "oauth", id_token: "test-id-token" },
      user: oauthUser,
    }),
    true,
  );
  status = 500;
  assert.equal(
    await signIn({
      account: { provider: "oauth", id_token: "test-id-token" },
      user: oauthUser,
    }),
    false,
  );
  assert.equal(await signIn({ account: { provider: "credentials" } }), true);
  assert.equal(fetchMock.mock.callCount(), 6);
  assert.deepEqual(
    fetchMock.mock.calls.map(({ arguments: [url] }) => url),
    [
      `${backend}/users/oidc`,
      `${backend}/users/profile`,
      `${backend}/users/oidc`,
      `${backend}/users/oidc`,
      `${backend}/users/profile`,
      `${backend}/users/oidc`,
    ],
  );
  for (const {
    arguments: [, options],
  } of fetchMock.mock.calls) {
    assert.equal(options.headers.Authorization, "Bearer test-id-token");
  }
});

test("invalid modes, missing secrets and insecure production URLs fail closed", () => {
  const valid = {
    ...common,
    AUTH_MODE: "credentials",
    LICENSEDB_API_URL: backend,
  };
  for (const override of [
    { AUTH_MODE: "unknown" },
    { AUTH_MODE: undefined },
    { NEXTAUTH_SECRET: "" },
    { NEXTAUTH_URL: "http://licenses.example.com" },
    { LICENSEDB_API_URL: "http://backend.example.com/api/v1" },
    { LICENSEDB_API_URL: "https://user:password@backend.example.com/api/v1" },
  ]) {
    assert.equal(
      getAuthConfiguration({ ...valid, ...override }).configured,
      false,
    );
  }
  assert.equal(
    getAuthConfiguration({
      ...valid,
      NODE_ENV: "development",
      NEXTAUTH_URL: "http://localhost:3000",
      LICENSEDB_API_URL: "http://127.0.0.1:4000/api/v1",
    }).configured,
    true,
  );
});

test("generic OAuth maps stable identities and enables protocol checks", () => {
  const provider = createOAuthProvider({
    OAUTH_WELL_KNOWN_URL: "https://identity.example.com/discovery",
  });
  assert.equal(provider.id, "oauth");
  assert.equal(provider.wellKnown, "https://identity.example.com/discovery");
  assert.deepEqual(provider.authorization, {
    params: { scope: "openid profile email" },
  });
  assert.equal(provider.token, undefined);
  assert.equal(provider.userinfo, undefined);
  assert.equal(provider.idToken, true);
  assert.deepEqual(provider.checks, ["pkce", "state", "nonce"]);
  assert.equal(
    provider.profile({ sub: "user-123", name: "Example" }).id,
    "user-123",
  );
  assert.throws(
    () => provider.profile({ email: "user@example.com" }),
    /InvalidOAuthProfile/,
  );
  assert.equal(
    createOAuthProvider({ OAUTH_PROFILE_ID_CLAIM: "account_id" }).profile({
      account_id: 42,
    }).id,
    "42",
  );
});

test("OAuth user creation posts the token to the backend", async (context) => {
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    async (url, options) => {
      assert.equal(url, `${backend}/users/oidc`);
      assert.equal(options.method, "POST");
      assert.equal(options.headers.Authorization, "Bearer oauth-token");
      assert.equal(options.headers["Content-Type"], "application/json");
      assert.deepEqual(JSON.parse(options.body), {});
      assert.equal(options.cache, "no-store");
      assert.equal(options.redirect, "error");
      assert.ok(options.signal instanceof AbortSignal);
      return new Response(null, { status: 201 });
    },
  );
  await createOAuthUser("oauth-token", `${backend}/`);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("OAuth user creation rejects a 403 response", async (context) => {
  context.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 403 }),
  );
  await assert.rejects(
    createOAuthUser("oauth-token", backend),
    /AuthenticationUnavailable/,
  );
});

test("OAuth user creation accepts an existing user conflict without a profile request", async (context) => {
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 409 }),
  );
  await assert.doesNotReject(createOAuthUser("oauth-token", backend));
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(fetchMock.mock.calls[0].arguments[0], `${backend}/users/oidc`);
});

test("OAuth user creation rejects missing tokens and backend errors", async (context) => {
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 401 }),
  );
  await assert.rejects(
    createOAuthUser(" ", backend),
    /AuthenticationUnavailable/,
  );
  assert.equal(fetchMock.mock.callCount(), 0);
  await assert.rejects(
    createOAuthUser("oauth-token", backend),
    /AuthenticationUnavailable/,
  );
});

test("credentials use the documented login and profile contracts", async (context) => {
  context.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    assert.ok(options.signal instanceof AbortSignal);
    if (url.endsWith("/login")) {
      assert.equal(url, `${backend}/login`);
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), {
        username: "fossy",
        password: "test-password",
      });
      return Response.json({ status: 200, data: tokenData });
    }
    assert.equal(url, `${backend}/users/profile`);
    assert.equal(options.headers.Authorization, "Bearer test-access-token");
    return Response.json({
      status: 200,
      data: [
        {
          id: "user-123",
          display_name: "Fossy",
          user_email: "fossy@example.com",
          user_level: "ADMIN",
        },
      ],
    });
  });
  const result = await loginWithCredentials(
    { username: " fossy ", password: "test-password" },
    backend,
  );
  assert.deepEqual(result.user, {
    id: "user-123",
    name: "Fossy",
    email: "fossy@example.com",
    role: "ADMIN",
  });
  assert.equal(result.tokens.accessToken, tokenData.access_token);
  assert.equal(result.tokens.refreshToken, tokenData.refresh_token);
});

test("backend profile fails safely for invalid responses and unrecognized roles", async (context) => {
  let payload = { data: [{ id: "1", user_level: "OTHER" }] };
  let status = 200;
  context.mock.method(globalThis, "fetch", async () =>
    Response.json(payload, { status }),
  );
  assert.equal((await getBackendProfile("token", backend)).role, undefined);
  payload = { data: [] };
  await assert.rejects(
    getBackendProfile("token", backend),
    /AuthenticationUnavailable/,
  );
  status = 403;
  await assert.rejects(
    getBackendProfile("token", backend),
    /AuthenticationUnavailable/,
  );
});

test("invalid input and wrong passwords never produce a user", async (context) => {
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 401 }),
  );
  assert.equal(
    await loginWithCredentials({ username: "", password: "password" }, backend),
    null,
  );
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal(
    await loginWithCredentials(
      { username: "fossy", password: "wrong-password" },
      backend,
    ),
    null,
  );
});

test("token refresh uses the backend refresh-token contract", async (context) => {
  context.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, `${backend}/refresh-token`);
    assert.deepEqual(JSON.parse(options.body), {
      refresh_token: "old-refresh-token",
    });
    return Response.json({ status: 200, data: tokenData });
  });
  assert.equal(
    (
      await refreshBackendTokens(
        {
          accessToken: "expired",
          refreshToken: "old-refresh-token",
          expiresAt: 0,
        },
        backend,
      )
    ).refreshToken,
    tokenData.refresh_token,
  );
});

test("invalid backend responses and errors fail without exposing sensitive details", async (context) => {
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: { access_token: "invalid" } }),
  );
  await assert.rejects(
    loginWithCredentials({ username: "fossy", password: "password" }, backend),
    /AuthenticationUnavailable/,
  );
  context.mock.method(globalThis, "fetch", async () => {
    throw new Error("sensitive backend detail");
  });
  await assert.rejects(
    loginWithCredentials({ username: "fossy", password: "password" }, backend),
    { message: "AuthenticationUnavailable" },
  );
});
