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
  new URL("../components/obligation-settings-section.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
  },
});
const exports = {};
let form;
let remove;
const runtime = require("react/jsx-runtime");
function capture(type, props, key, create) {
  if (type === "form") form = props;
  if (type === "button" && props.onClick) remove = props.onClick;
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
      return { useState: (value) => [value || "Example", () => {}] };
    if (name === "next-intl") return { useTranslations: () => (key) => key };
    if (name === "@/components/ui/button") return { Button: "button" };
    if (name === "@/components/ui/action-button")
      return { ActionButton: "button" };
    if (name === "@/components/ui/local-icon") return { LocalIcon: () => null };
    if (name === "@/lib/obligation-styles")
      return { DEFAULT_CLASSIFICATION_COLOR: "#336699" };
    return require(name);
  },
});

test("classification settings display colors and forward add and remove actions", () => {
  const added = [];
  const removed = [];
  const html = renderToStaticMarkup(
    createElement(exports.ObligationSettingsSection, {
      kind: "classification",
      items: [{ value: "Sample", color: "#123456" }],
      pending: false,
      onAdd: (value, color) => added.push([value, color]),
      onRemove: (value) => removed.push(value),
    }),
  );
  assert.match(html, /type="color"/);
  assert.match(html, /colorPicker/);
  assert.match(html, /Sample - #123456/);
  form.onSubmit({ preventDefault() {} });
  remove();
  assert.deepEqual(added, [["Example", "#336699"]]);
  assert.deepEqual(removed, ["Sample"]);
});
