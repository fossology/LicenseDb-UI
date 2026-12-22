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

const { getAuditPage } = await import("../lib/audits-client.ts");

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
          user: { display_name: "Alice", user_name: "alice" },
          type: "license",
          type_id: "license-123",
          timestamp: "2026-01-01",
        },
        {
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
        actor: "Alice",
        type: "license",
        entityId: "license-123",
        timestamp: "2026-01-01",
      },
      {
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
