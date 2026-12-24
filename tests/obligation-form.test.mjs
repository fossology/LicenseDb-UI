// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/obligation-form.tsx", import.meta.url),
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
    if (name === "react") return { useState: (value) => [value, () => {}] };
    if (name === "next-intl") return { useTranslations: () => (key) => key };
    if (name === "@tanstack/react-query")
      return {
        useQuery: ({ queryKey }) =>
          queryKey[0] === "obligation-settings"
            ? { data: { type: [], category: [], classification: [] } }
            : {
                data:
                  queryKey[0] === "obligation-license-previews"
                    ? []
                    : undefined,
              },
        useMutation: () => ({ isPending: false, isError: false }),
        useQueryClient: () => ({}),
      };
    if (name === "@/hooks/use-debounced-value")
      return { useDebouncedValue: (value) => value };
    if (name === "@/components/obligation-api-provider")
      return { useObligationApiUrl: () => "https://backend.example" };
    if (name === "@/components/obligation-similarity")
      return { ObligationSimilarity: () => null };
    if (name === "@/components/ui/action-button")
      return {
        ActionButton: ({ children }) => createElement("button", null, children),
      };
    if (name === "@/i18n/navigation")
      return {
        useRouter: () => ({}),
        Link: ({ children }) => createElement("a", null, children),
      };
    if (name === "@/lib/obligations-client") return {};
    return require(name);
  },
});

test("required obligation fields have visible markers and native validation", () => {
  const html = renderToStaticMarkup(createElement(exports.ObligationForm));
  const labels = Array.from(
    html.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/g),
    (match) => match[0],
  );
  for (const [field, text] of [
    ["topic", "topic"],
    ["classification", "classification"],
    ["category", "category"],
    ["type", "type"],
    ["text", "fullText"],
  ]) {
    const label = labels.find((item) => item.includes(`name="${field}"`));
    assert.ok(label, `missing label for ${field}`);
    assert.match(
      label,
      new RegExp(`${text}<span aria-hidden="true"[^>]*>\\*</span>`),
    );
    assert.match(label, /required=""/);
  }
  assert.ok(html.indexOf('name="comment"') < html.indexOf('name="active"'));
  assert.ok(html.indexOf('name="active"') < html.indexOf('name="license_id"'));
});
