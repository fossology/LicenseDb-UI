// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { cloneElement, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/obligation-details.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

test("details show backend fields, read-only text, similarity and correct action links", () => {
  const exports = {};
  const item = {
    id: "obligation/1",
    topic: "Example topic",
    text: "Example text from the backend",
    classification: "WHITE",
    category: "GENERAL",
    type: "RISK",
    license_ids: ["license-1"],
    comment: "Example comment",
    active: true,
    text_updatable: false,
  };
  let similarity;
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQuery: ({ queryKey }) =>
            queryKey[0] === "obligation"
              ? { data: item }
              : { data: { classification: [] } },
        };
      if (name === "@/i18n/navigation")
        return {
          Link: ({ children, href, ...props }) =>
            createElement("a", { href, ...props }, children),
        };
      if (name === "@/components/obligation-api-provider")
        return { useObligationApiUrl: () => "https://backend.example" };
      if (name === "@/components/obligation-classification")
        return {
          ObligationClassification: ({ value }) =>
            createElement("span", null, value),
        };
      if (name === "@/components/obligation-status")
        return {
          ObligationStatus: ({ active }) =>
            createElement("span", null, active ? "Active" : ""),
        };
      if (name === "@/components/obligation-similarity")
        return {
          ObligationSimilarity: (props) => {
            similarity = props;
            return null;
          },
        };
      if (name === "@/components/ui/action-button")
        return {
          ActionButton: ({ render, children }) =>
            cloneElement(render, {}, children),
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/lib/obligations-client") return {};
      return require(name);
    },
  });
  const html = renderToStaticMarkup(
    createElement(exports.ObligationDetails, { id: item.id }),
  );
  assert.match(html, /Example topic/);
  assert.match(html, /license-1/);
  assert.match(html, /Example comment/);
  assert.match(html, /<textarea[^>]*readonly=""/i);
  assert.match(html, /href="\/obligations\/compare\?first=obligation%2F1"/);
  assert.match(html, /href="\/obligations\/obligation%2F1\/edit"/);
  assert.equal(similarity.text, item.text);
  assert.equal(similarity.excludeId, item.id);
});
