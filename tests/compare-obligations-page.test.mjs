// SPDX-FileCopyrightText: 2026 Siemens AG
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
  new URL("../components/compare-obligations-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

test("obligation picker searches the backend, selects one item and closes accessibly", async () => {
  const exports = {};
  const states = [null, null, 1, "", 1, "id-1"];
  const updates = [];
  const queries = [];
  const effects = [];
  const calls = [];
  const item = { id: "id-1", topic: "Demo" };
  const dialog = {
    open: false,
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
  };
  const input = {
    focused: false,
    focus() {
      this.focused = true;
    },
  };
  let stateIndex = 0;
  let refIndex = 0;
  let form;
  let dialogProps;
  const runtime = require("react/jsx-runtime");
  function capture(type, props, key, create) {
    if (type === "dialog") dialogProps = props;
    if (type === "form") form = props;
    return create(type, props, key);
  }
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx: (type, props, key) => capture(type, props, key, runtime.jsx),
          jsxs: (type, props, key) => capture(type, props, key, runtime.jsxs),
        };
      if (name === "react")
        return {
          useState: () => {
            const index = stateIndex++;
            return [states[index], (value) => updates.push([index, value])];
          },
          useRef: () => ({ current: refIndex++ === 0 ? dialog : input }),
          useEffect: (effect) => effects.push(effect),
        };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "next/navigation")
        return { useSearchParams: () => ({ get: () => null }) };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (options) => {
            queries.push(options);
            return options.queryKey[1] === "picker"
              ? { data: { data: [item], total: 1 } }
              : {};
          },
        };
      if (name === "@/components/obligation-api-provider")
        return { useObligationApiUrl: () => "https://backend.example" };
      if (name === "@/components/obligation-classification")
        return { ObligationClassification: () => null };
      if (name === "@/components/ui/button") return { Button: "button" };
      if (name === "@/components/ui/action-button")
        return { ActionButton: "button" };
      if (name === "@/components/ui/comparison-selector")
        return { ComparisonSelector: () => null };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/ui/two-column-layout")
        return {
          TwoColumnLayout: ({ first, second }) =>
            createElement(Fragment, null, first, second),
        };
      if (name === "@/hooks/use-debounced-value")
        return { useDebouncedValue: (value) => value };
      if (name === "@/lib/obligations-client")
        return { listObligations: (...args) => calls.push(args) };
      return require(name);
    },
  });
  const html = renderToStaticMarkup(
    createElement(exports.CompareObligationsPage),
  );
  assert.match(html, /type="checkbox"/);
  assert.match(html, /Demo/);
  assert.doesNotMatch(html, />search<\/button>/);
  effects.forEach((effect) => effect());
  assert.equal(dialog.open, true);
  assert.equal(input.focused, true);
  await queries.find((query) => query.queryKey[1] === "picker").queryFn();
  assert.equal(calls[0][1].limit, 20);
  assert.equal(calls[0][1].search, "");
  form.onSubmit({ preventDefault() {} });
  assert.equal(dialog.open, false);
  assert.equal(updates[0][1], item);
  dialogProps.onClose();
  assert.equal(updates.at(-1)[1], null);
});
