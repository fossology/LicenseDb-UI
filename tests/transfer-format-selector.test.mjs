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
  new URL("../components/ui/transfer-format-selector.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderSelector(value, allowClear = true) {
  const exports = {};
  const inputs = [];
  const changes = [];
  const runtime = require("react/jsx-runtime");
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx(type, props, key) {
            if (type === "input") inputs.push(props);
            return runtime.jsx(type, props, key);
          },
        };
      return require(name);
    },
  });
  renderToStaticMarkup(
    createElement(exports.TransferFormatSelector, {
      name: "format",
      legend: "Format",
      value,
      ...(allowClear ? { allowClear: true, hint: "Choose one or clear" } : {}),
      onChange: (selection) => changes.push(selection),
    }),
  );
  return { inputs, changes };
}

test("optional format starts empty, chooses one and clears the chosen option", () => {
  const empty = renderSelector(null);
  assert.deepEqual(
    empty.inputs.map((input) => input.checked),
    [false, false],
  );
  empty.inputs[0].onChange();
  assert.deepEqual(empty.changes, ["json"]);
  const json = renderSelector("json");
  assert.deepEqual(
    json.inputs.map((input) => input.checked),
    [true, false],
  );
  json.inputs[0].onChange();
  json.inputs[1].onChange();
  assert.deepEqual(json.changes, [null, "csv"]);
  assert.equal(json.inputs[0]["aria-describedby"], "format-hint");
});

test("existing license format selector remains a radio group", () => {
  const selector = renderSelector("json", false);
  assert.deepEqual(
    selector.inputs.map((input) => input.type),
    ["radio", "radio"],
  );
  selector.inputs[0].onChange();
  assert.deepEqual(selector.changes, ["json"]);
});
