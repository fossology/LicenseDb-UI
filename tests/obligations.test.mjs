// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next-auth/react") {
      return {
        url: "data:text/javascript,export const getSession = async () => { globalThis.obligationTestCalls = (globalThis.obligationTestCalls || 0) + 1; return globalThis.obligationTestSession; }",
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

const api = await import("../lib/obligations-client.ts");
const { obligationsFromCsv, obligationsToCsv, validateObligations } =
  await import("../lib/obligation-transfer.ts");
const { classificationStyle } = await import("../lib/obligation-styles.ts");
const sample = {
  id: "abc",
  topic: "=formula",
  type: "RISK",
  text: 'First line\r\nSecond, "quoted"',
  classification: "CUSTOM",
  category: "GENERAL",
  comment: "'original",
  active: false,
  text_updatable: true,
  license_ids: ["license-id"],
  external_ref: { obligation_explanation: "  preserve " },
};

test("list uses backend pagination, search, ordering, and refreshed session", async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.obligationTestSession;
  });
  globalThis.obligationTestSession = {
    user: { id: "user" },
    backendAccessToken: "refreshed",
  };
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return Response.json({
      data: [sample],
      paginationmeta: { resource_count: 21 },
    });
  };
  const result = await api.listObligations("https://example.test/api/", {
    page: 2,
    limit: 10,
    search: "a & b",
    orderBy: "desc",
  });
  assert.equal(result.total, 21);
  assert.deepEqual(result.data, [sample]);
  assert.deepEqual(Object.fromEntries(request.url.searchParams), {
    active: "true",
    page: "2",
    limit: "10",
    order_by: "desc",
    search: "a & b",
  });
  assert.equal(
    new Headers(request.options.headers).get("authorization"),
    "Bearer refreshed",
  );
  assert.equal(request.options.cache, "no-store");
});

test("deactivation handles 204 and similarity accepts backend array", async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.obligationTestSession;
  });
  globalThis.obligationTestSession = {
    user: { id: "user" },
    backendAccessToken: "token",
  };
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return options.method === "DELETE"
      ? new Response(null, { status: 204 })
      : Response.json([
          { id: "id", topic: "topic", text: "text", similarity: 0.9 },
        ]);
  };
  await api.deactivateObligation("https://example.test/api", "id/with space");
  const similar = await api.findSimilarObligations(
    "https://example.test/api",
    "some text",
    new AbortController().signal,
  );
  assert.match(requests[0].url, /id%2Fwith%20space$/);
  assert.deepEqual(JSON.parse(requests[1].options.body), { text: "some text" });
  assert.equal(similar[0].similarity, 0.9);
  globalThis.fetch = async () =>
    Response.json({
      data: [{ id: "id", topic: "topic", text: "text", similarity: 0.7 }],
    });
  assert.equal(
    (
      await api.findSimilarObligations(
        "https://example.test/api",
        "text",
        new AbortController().signal,
      )
    )[0].similarity,
    0.7,
  );
  globalThis.fetch = async () =>
    Response.json([{ id: "id", topic: "topic", text: "text", similarity: 1.1 }]);
  await assert.rejects(
    api.findSimilarObligations(
      "https://example.test/api",
      "text",
      new AbortController().signal,
    ),
    /Invalid similarity response/,
  );
});

test("settings requests share a refresh and reject malformed responses", async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.obligationTestSession;
    delete globalThis.obligationTestCalls;
  });
  globalThis.obligationTestSession = {
    user: { id: "user" },
    backendAccessToken: "token",
  };
  globalThis.obligationTestCalls = 0;
  globalThis.fetch = async (url) => {
    if (url.includes("/types?"))
      return Response.json({ data: [{ type: "RISK" }] });
    if (url.includes("/categories?"))
      return Response.json({ data: [{ category: "GENERAL" }] });
    return Response.json({
      data: [{ classification: "CUSTOM", color: "#123456" }],
    });
  };
  const result = await api.getObligationSettings("https://example.test/api");
  assert.equal(globalThis.obligationTestCalls, 1);
  assert.equal(result.classification[0].color, "#123456");
  globalThis.fetch = async () => Response.json({});
  await assert.rejects(
    api.getObligationSettings("https://example.test/api"),
    /Invalid obligation settings/,
  );
});

test("export uses the all-status endpoint and import requires confirmation for IDs", async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    delete globalThis.obligationTestSession;
  });
  globalThis.obligationTestSession = {
    user: { id: "user" },
    backendAccessToken: "token",
  };
  let url;
  globalThis.fetch = async (requestUrl) => {
    url = requestUrl;
    return Response.json([sample]);
  };
  assert.deepEqual(await api.exportObligations("https://example.test/api"), [
    sample,
  ]);
  assert.match(url, /\/obligations\/export$/);
  await assert.rejects(
    api.importObligations("https://example.test/api", [sample], false),
    /confirmation/,
  );
});

test("CSV escapes spreadsheet formulas and preserves data on re-import", () => {
  const csv = obligationsToCsv([sample]);
  assert.match(csv, /'=formula/);
  assert.deepEqual(obligationsFromCsv(csv), [sample]);
  const withNullComment = { ...sample, comment: null };
  assert.deepEqual(obligationsFromCsv(obligationsToCsv([withNullComment])), [
    withNullComment,
  ]);
});

test("import rejects malformed CSV, invalid booleans, and invalid rows", () => {
  assert.throws(() =>
    obligationsFromCsv(
      'topic,type,text,classification,category\nx,RISK,"unterminated',
    ),
  );
  const csv = obligationsToCsv([sample]).replace(",false,true,", ",treu,true,");
  assert.throws(() => obligationsFromCsv(csv), /boolean/);
  assert.throws(
    () => validateObligations([sample, { ...sample, topic: "" }]),
    /row 2/,
  );
});

test("demo data is importable without overwriting existing IDs", async () => {
  const contents = await readFile(
    new URL("../examples/demo-obligations.json", import.meta.url),
    "utf8",
  );
  const items = validateObligations(JSON.parse(contents));
  assert.ok(items.length > 1);
  assert.ok(items.every((item) => !item.id));
});

test("classification color chooses a contrasting foreground", () => {
  assert.equal(classificationStyle("#ffffff").color, "var(--color-black)");
  assert.equal(classificationStyle("#000000").color, "var(--color-white)");
  assert.equal(classificationStyle("not-a-color"), undefined);
});
