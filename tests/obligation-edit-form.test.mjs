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
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderEdit(textUpdatable) {
  const obligation = {
    topic: "Example",
    text: "Existing obligation text",
    classification: "WHITE",
    category: "GENERAL",
    type: "RISK",
    license_ids: ["a", "b"],
    comment: null,
    active: true,
    text_updatable: textUpdatable,
    external_ref: { obligation_suffix: "preserve" },
  };
  const exports = {};
  const runtime = require("react/jsx-runtime");
  let form;
  let submitted;
  let similarity;
  runInNewContext(outputText, {
    exports,
    FormData: class {
      get(name) {
        return (
          {
            topic: "Example",
            text: obligation.text,
            type: "RISK",
            classification: "WHITE",
            category: "GENERAL",
            comment: "",
          }[name] ?? null
        );
      }
      has(name) {
        return (
          name === "active" || (name === "text_updatable" && textUpdatable)
        );
      }
    },
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx(type, props, key) {
            if (type === "form") form = props;
            return runtime.jsx(type, props, key);
          },
          jsxs(type, props, key) {
            if (type === "form") form = props;
            return runtime.jsxs(type, props, key);
          },
        };
      if (name === "react") return { useState: (value) => [value, () => {}] };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQuery: ({ queryKey }) =>
            queryKey[0] === "obligation"
              ? { data: obligation }
              : queryKey[0] === "obligation-settings"
                ? { data: { classification: [], category: [], type: [] } }
                : {},
          useMutation: () => ({
            mutate: (payload) => {
              submitted = payload;
            },
          }),
          useQueryClient: () => ({}),
        };
      if (name === "@/i18n/navigation")
        return {
          Link: ({ children }) => createElement("a", null, children),
          useRouter: () => ({}),
        };
      if (name === "@/components/obligation-api-provider")
        return { useObligationApiUrl: () => "https://backend.example" };
      if (name === "@/components/obligation-similarity")
        return {
          ObligationSimilarity: (props) => {
            similarity = props;
            return null;
          },
        };
      if (name === "@/components/ui/action-button")
        return {
          ActionButton: ({ children }) =>
            createElement("button", null, children),
        };
      if (name === "@/lib/obligations-client") return {};
      return require(name);
    },
  });
  const html = renderToStaticMarkup(
    createElement(exports.ObligationForm, { id: "ob-1" }),
  );
  form.onSubmit({ preventDefault() {}, currentTarget: {} });
  return { html, similarity, submitted };
}

test("editing preserves associations and backend text restrictions while checking existing text", () => {
  const locked = renderEdit(false);
  assert.match(
    locked.html,
    /<input(?=[^>]*name="topic")(?=[^>]*readonly="")[^>]*>/i,
  );
  assert.match(locked.html, /name="text"[^>]*readOnly=""/i);
  assert.ok(
    locked.html.indexOf("associatedLicenses") <
      locked.html.indexOf('name="active"'),
  );
  assert.ok(
    locked.html.indexOf('name="active"') <
      locked.html.indexOf('name="comment"'),
  );
  assert.equal(locked.similarity.text, "Existing obligation text");
  assert.equal(locked.similarity.excludeId, "ob-1");
  assert.deepEqual(Array.from(locked.submitted.license_ids), ["a", "b"]);
  assert.equal(locked.submitted.external_ref.obligation_suffix, "preserve");
  assert.equal(locked.submitted.comment, null);
  const editable = renderEdit(true);
  assert.doesNotMatch(editable.html, /name="text"[^>]*readOnly=""/i);
});
