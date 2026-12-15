// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { toDashboardData, toRiskSegments } from "../lib/dashboard-data.ts";
import { formatTimestamp } from "../lib/utils.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: "data:text/javascript,export {}", shortCircuit: true };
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

const { getDashboardData } = await import("../lib/dashboard.ts");
const { getAuditChanges } = await import("../lib/audit-changes.ts");

test("audit changes use the authenticated backend endpoint and preserve values", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: [
        { id: "change-1", field: "text", old_value: "", updated_value: "new" },
      ],
    }),
  );
  assert.deepEqual(
    await getAuditChanges("https://backend.example/api/", "secret", "audit/1"),
    [{ id: "change-1", field: "text", oldValue: "", updatedValue: "new" }],
  );
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, "https://backend.example/api/audits/audit%2F1/changes");
  assert.equal(
    new Headers(options.headers).get("authorization"),
    "Bearer secret",
  );
  assert.equal(options.cache, "no-store");
});

test("audit changes reject malformed data and propagate backend errors", async (context) => {
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: null }),
  );
  await assert.rejects(
    getAuditChanges("https://backend.example", "token", "audit"),
    /Invalid audit response/,
  );
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Forbidden" }, { status: 403 }),
  );
  await assert.rejects(
    getAuditChanges("https://backend.example", "token", "audit"),
    { status: 403 },
  );
});

test("server dashboard loader authenticates both backend requests", async (context) => {
  const requests = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, options });
    return Response.json(
      url.endsWith("/dashboard")
        ? { data: { licenses_count: 3 } }
        : { data: [{ user: { user_name: "alice" }, type: "license" }] },
    );
  });

  const data = await getDashboardData("https://backend.example/api/", "secret");

  assert.equal(data.licensesCount, 3);
  assert.equal(data.recentChanges[0].actor, "alice");
  assert.deepEqual(requests.map((request) => request.url).sort(), [
    "https://backend.example/api/audits?limit=8&page=1",
    "https://backend.example/api/dashboard",
  ]);
  for (const { options } of requests) {
    assert.equal(
      new Headers(options.headers).get("authorization"),
      "Bearer secret",
    );
    assert.equal(options.cache, "no-store");
  }
});

test("server dashboard loader propagates backend failures", async (context) => {
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Unavailable" }, { status: 503 }),
  );
  await assert.rejects(getDashboardData("https://backend.example", "secret"), {
    status: 503,
  });
});

test("dashboard does not request data without a token", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch");
  await assert.rejects(getDashboardData("https://backend.example", ""), {
    message: "Dashboard token missing.",
  });
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("dashboard propagates backend authorization failures", async (context) => {
  for (const status of [401, 403]) {
    context.mock.method(globalThis, "fetch", async () =>
      Response.json({ error: "Not authorized" }, { status }),
    );
    await assert.rejects(getDashboardData("https://backend.example", "token"), {
      status,
    });
  }
});

test("dashboard data maps backend counts, risks and audit users", () => {
  assert.deepEqual(
    toDashboardData(
      {
        licenses_count: 4,
        obligations_count: 2,
        users_count: 3,
        monthly_license_changes_count: 1,
        risk_license_frequency: [{ risk: 2, count: 4 }],
      },
      [
        {
          id: "audit-1",
          entity: { shortname: "MIT" },
          user: { display_name: "Alice", user_name: "alice" },
          type: "license",
          timestamp: "2026-01-01",
        },
      ],
    ),
    {
      licensesCount: 4,
      obligationsCount: 2,
      usersCount: 3,
      monthlyLicenseChangesCount: 1,
      riskLicenseFrequency: [{ risk: 2, count: 4 }],
      recentChanges: [
        {
          auditId: "audit-1",
          entityLabel: "MIT",
          actor: "Alice",
          type: "license",
          timestamp: "2026-01-01",
        },
      ],
    },
  );
});

test("dashboard data distinguishes missing counts and incomplete risk data from zero", () => {
  assert.deepEqual(
    toDashboardData(
      {
        licenses_count: 0,
        users_count: null,
        risk_license_frequency: [{ risk: 1, count: null }],
      },
      [],
    ),
    {
      licensesCount: 0,
      obligationsCount: null,
      usersCount: null,
      monthlyLicenseChangesCount: null,
      riskLicenseFrequency: null,
      recentChanges: [],
    },
  );
});

test("dashboard data rejects malformed responses instead of displaying zeros", () => {
  assert.throws(() => toDashboardData(null, []), /Invalid dashboard response/);
  assert.throws(() => toDashboardData({}, null), /Invalid dashboard response/);
  assert.throws(
    () => toDashboardData({ licenses_count: -1 }, []),
    /Invalid dashboard count/,
  );
  assert.throws(
    () => toDashboardData({ licenses_count: "2" }, []),
    /Invalid dashboard count/,
  );
  assert.throws(
    () =>
      toDashboardData(
        { risk_license_frequency: [{ risk: "bad", count: 1 }] },
        [],
      ),
    /Invalid dashboard risk distribution/,
  );
});

test("risk chart percentages use risk totals and colors remain stable when reordered", () => {
  const first = toRiskSegments([
    { risk: 2, count: 3 },
    { risk: 5, count: 1 },
  ]);
  const reordered = toRiskSegments([
    { risk: 5, count: 1 },
    { risk: 2, count: 3 },
  ]);
  assert.equal(first[0].percentage, 75);
  assert.equal(first[1].percentage, 25);
  assert.equal(first[0].color, reordered[1].color);
  assert.equal(first[1].color, reordered[0].color);
  assert.equal(toRiskSegments([{ risk: 0, count: 0 }])[0].percentage, 0);
});

test("timestamps use the selected locale and UTC", () => {
  assert.equal(formatTimestamp(null, "en"), "-");
  assert.equal(formatTimestamp("invalid", "en"), "-");
  assert.equal(
    formatTimestamp("2026-01-01T01:00:00+02:00", "en"),
    formatTimestamp("2025-12-31T23:00:00Z", "en"),
  );
});
