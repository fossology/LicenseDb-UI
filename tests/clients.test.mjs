// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire, registerHooks } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    }
    if (specifier === "next-auth/react") {
      return {
        url: "data:text/javascript,export const getSession = async () => { globalThis.clientSessionCalls++; return globalThis.clientTestSession; }",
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

const { getClients } = await import("../lib/clients.ts");
const { createClient, revokeClient } = await import("../lib/clients-client.ts");
const require = createRequire(import.meta.url);

test("client requests use the documented endpoints and authenticated payloads", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.clientSessionCalls = 0;
  globalThis.clientTestSession = {
    user: { id: "1" },
    backendAccessToken: "token",
  };
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (options.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json({
      data: [
        {
          id: "1",
          client_id: "client",
          add_date: "2026-06-24",
          description: "CI",
        },
      ],
    });
  };
  try {
    assert.equal(
      (await getClients("https://example.test/api/", "token"))[0].client_id,
      "client",
    );
    await createClient("https://example.test/api/", "client", "CI");
    await revokeClient("https://example.test/api/", "client");
    assert.equal(calls.length, 3);
    assert.equal(globalThis.clientSessionCalls, 2);
    assert.equal(calls[0].url, "https://example.test/api/oidcClients");
    assert.equal(
      new Headers(calls[0].options.headers).get("authorization"),
      "Bearer token",
    );
    assert.equal(calls[1].options.method, "POST");
    assert.deepEqual(JSON.parse(calls[1].options.body), {
      clientId: "client",
      description: "CI",
    });
    assert.equal(calls[2].options.method, "DELETE");
    assert.deepEqual(JSON.parse(calls[2].options.body), { clientId: "client" });
    assert.equal(
      new Headers(calls[2].options.headers).get("authorization"),
      "Bearer token",
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.clientTestSession;
    delete globalThis.clientSessionCalls;
  }
});

test("client row shows a disabled edit action and an enabled revoke action", async () => {
  const source = await readFile(
    new URL("../components/manage-clients-page.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react")
        return {
          useState: (value) => [value, () => {}],
          useEffect: () => {},
          useMemo: (fn) => fn(),
          useRef: () => ({ current: null }),
        };
      if (name === "next-intl")
        return {
          useLocale: () => "en",
          useTranslations: () => (key) => key,
        };
      if (name === "@/components/ui/button")
        return {
          Button: ({ children, disabled, "aria-label": label }) =>
            createElement(
              "button",
              { disabled, "aria-label": label },
              children,
            ),
        };
      if (name === "@/components/ui/local-icon")
        return {
          LocalIcon: ({ name }) => createElement("span", { "data-icon": name }),
        };
      if (name === "@/components/ui/data-table")
        return {
          features: {},
          DataTable: ({ data, columns }) =>
            columns
              .find((column) => column.id === "actions")
              .cell({
                row: { original: data[0] },
              }),
        };
      if (name === "@/components/ui/table-footer")
        return { TableFooter: () => null };
      if (name === "@/i18n/navigation")
        return { useRouter: () => ({ refresh() {} }) };
      if (name === "@/lib/clients-client") return {};
      if (name === "@/lib/api") return {};
      return require(name);
    },
  });
  const html = renderToStaticMarkup(
    exports.ManageClientsPage({
      clients: [
        { id: "1", client_id: "client", description: "", add_date: "" },
      ],
      backendUrl: "https://example.test",
    }),
  );
  assert.match(
    html,
    /<button disabled="" aria-label="editUnavailable"><span data-icon="edit_24px\.svg"/,
  );
  assert.match(
    html,
    /<button aria-label="revokeClient"><span data-icon="delete_24px\.svg"/,
  );
});

test("client operations reject malformed responses and missing sessions", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({});
  try {
    await assert.rejects(
      getClients("https://example.test", "token"),
      /Invalid client response/,
    );
    await assert.rejects(
      getClients("https://example.test", " "),
      /token missing/,
    );
    globalThis.clientTestSession = null;
    await assert.rejects(
      revokeClient("https://example.test", "client"),
      /authenticated/,
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.clientTestSession;
  }
});

test("client mutations propagate backend errors", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.clientTestSession = {
    user: { id: "1" },
    backendAccessToken: "token",
  };
  globalThis.fetch = async () => new Response(null, { status: 403 });
  try {
    await assert.rejects(createClient("https://example.test", "client", ""), {
      status: 403,
    });
    await assert.rejects(revokeClient("https://example.test", "client"), {
      status: 403,
    });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.clientTestSession;
  }
});
