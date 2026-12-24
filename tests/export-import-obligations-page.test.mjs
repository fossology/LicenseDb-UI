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
import * as transfer from "../lib/obligation-transfer.ts";

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/export-import-obligations-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderPage() {
  const exports = {};
  const states = [];
  const selectors = [];
  const buttons = [];
  const imports = [];
  let stateIndex = 0;
  let input;
  let markup;
  const runtime = require("react/jsx-runtime");
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react")
        return {
          useState(initial) {
            const index = stateIndex++;
            if (!(index in states)) states[index] = initial;
            return [
              states[index],
              (value) => {
                states[index] = value;
              },
            ];
          },
          useRef: () => ({ current: null }),
          useEffect: () => {},
        };
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx(type, props, key) {
            if (type === "input" && props.type === "file") input = props;
            return runtime.jsx(type, props, key);
          },
        };
      if (name === "next-intl")
        return {
          useTranslations: () => (key, values) =>
            values ? `${key}:${JSON.stringify(values)}` : key,
        };
      if (name === "@tanstack/react-query")
        return {
          useQueryClient: () => ({ invalidateQueries: async () => {} }),
        };
      if (name === "@/components/obligation-api-provider")
        return { useObligationApiUrl: () => "https://backend.example" };
      if (name === "@/components/ui/action-button")
        return {
          ActionButton: (props) => {
            buttons.push(props);
            return createElement("button", null, props.children);
          },
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/ui/two-column-layout")
        return {
          TwoColumnLayout: ({ first, second }) =>
            createElement(Fragment, null, first, second),
        };
      if (name === "@/components/ui/transfer-format-selector")
        return {
          TransferFormatSelector: (props) => {
            selectors.push(props);
            return null;
          },
        };
      if (name === "@/lib/obligation-transfer") return transfer;
      if (name === "@/lib/obligations-client")
        return {
          importObligations: async (_url, items, allowOverwrite) => {
            imports.push({ items, allowOverwrite });
            return items.map(() => ({ status: 201 }));
          },
        };
      return require(name);
    },
  });
  function render() {
    stateIndex = 0;
    selectors.length = 0;
    buttons.length = 0;
    markup = renderToStaticMarkup(
      createElement(exports.ExportImportObligationsPage),
    );
  }
  async function selectFile(content) {
    await input.onChange({
      target: { files: [{ text: async () => content }], value: "selected" },
    });
  }
  render();
  return {
    render,
    selectFile,
    selectors,
    buttons,
    imports,
    get markup() {
      return markup;
    },
  };
}

test("formats begin unselected, remain independent, and require a choice before actions", () => {
  const page = renderPage();
  assert.equal(page.selectors[0].value, null);
  assert.equal(page.selectors[1].value, null);
  const exportButton = page.buttons.find(
    (button) =>
      Array.isArray(button.children) &&
      button.children.includes("exportAction"),
  );
  exportButton.onClick();
  page.render();
  assert.match(page.markup, /formatRequired/);
  page.selectors[0].onChange("csv");
  page.render();
  assert.equal(page.selectors[0].value, "csv");
  assert.equal(page.selectors[1].value, null);
  page.selectors[0].onChange(null);
  page.render();
  assert.equal(page.selectors[0].value, null);
});

test("empty JSON gives a specific error; populated demo JSON reaches the import API", async () => {
  const page = renderPage();
  page.selectors[1].onChange("json");
  page.render();
  await page.selectFile("[]");
  page.render();
  assert.match(page.markup, /importEmpty/);
  assert.equal(page.imports.length, 0);

  const demo = await readFile(
    new URL("../examples/demo-obligations.json", import.meta.url),
    "utf8",
  );
  await page.selectFile(`\uFEFF${demo}`);
  page.render();
  assert.equal(page.imports.length, 1);
  assert.equal(page.imports[0].items.length, 3);
  assert.equal(page.imports[0].allowOverwrite, false);
  assert.match(page.markup, /imported/);
});

test("invalid record identifies its row and does not send an import", async () => {
  const page = renderPage();
  page.selectors[1].onChange("json");
  page.render();
  await page.selectFile('[{"topic":"incomplete"}]');
  page.render();
  assert.match(page.markup, /importInvalidRow.*row.*1/);
  assert.equal(page.imports.length, 0);
});
