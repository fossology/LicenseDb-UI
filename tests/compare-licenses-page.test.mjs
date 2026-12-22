// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/compare-licenses-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderCompare({
  first = null,
  second = null,
  firstId = null,
  pickerOpen = false,
} = {}) {
  const states = [pickerOpen ? 1 : null, first, second, "", 1, null];
  const queries = [];
  const effects = [];
  const updates = [];
  const dialog = {
    open: false,
    showModal() {
      this.open = true;
    },
  };
  const searchInput = {
    focused: false,
    focus() {
      this.focused = true;
    },
  };
  let refIndex = 0;
  let dialogProps;
  let stateIndex = 0;
  const exports = {};
  const runtime = require("react/jsx-runtime");
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx: (type, props, key) => {
            if (type === "dialog") dialogProps = props;
            return runtime.jsx(type, props, key);
          },
        };
      if (name === "react")
        return {
          useState: () => {
            const index = stateIndex++;
            return [states[index], (value) => updates.push([index, value])];
          },
          useRef: () => ({ current: refIndex++ === 0 ? dialog : searchInput }),
          useEffect: (effect) => effects.push(effect),
        };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "next/navigation")
        return { useSearchParams: () => ({ get: () => firstId }) };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (options) => {
            queries.push(options);
            return {};
          },
        };
      if (name === "@/components/ui/button")
        return {
          Button: ({ children }) => createElement("button", null, children),
        };
      if (name === "@/components/ui/two-column-layout")
        return {
          TwoColumnLayout: ({ first, second }) =>
            createElement(Fragment, null, first, second),
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/license-status")
        return { LicenseStatus: () => null };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "https://backend.example" };
      if (name === "@/hooks/use-debounced-value")
        return { useDebouncedValue: (value) => value };
      if (name === "@/lib/licenses-client") return {};
      return require(name);
    },
  });
  const html = renderToStaticMarkup(createElement(exports.CompareLicensesPage));
  return { html, queries, effects, updates, dialog, dialogProps, searchInput };
}

test("comparison fetches a URL selection but reuses picker records", () => {
  const fromUrl = renderCompare({ firstId: "url-id" });
  assert.equal(fromUrl.queries.length, 1);
  assert.deepEqual(Array.from(fromUrl.queries[0].queryKey), [
    "license",
    "url-id",
  ]);
  assert.equal(fromUrl.queries[0].enabled, true);

  const selected = renderCompare({
    firstId: "url-id",
    first: { id: "1", shortName: "First" },
    second: { id: "2", shortName: "Second" },
  });

  assert.equal(selected.queries.length, 1);
  assert.equal(selected.queries[0].enabled, false);
  assert.match(selected.html, /First/);
  assert.match(selected.html, /Second/);
});

test("comparison picker opens a native modal and responds to closing", () => {
  const page = renderCompare({ pickerOpen: true });
  assert.ok(page.dialogProps);
  page.effects.forEach((effect) => effect());
  assert.equal(page.dialog.open, true);
  assert.equal(page.searchInput.focused, true);
  page.dialogProps.onClose();
  assert.deepEqual(page.updates[0], [0, null]);
});
