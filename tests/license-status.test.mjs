// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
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
  new URL("../components/license-status.tsx", import.meta.url),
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
    if (name === "next-intl") return { useTranslations: () => (key) => key };
    return require(name);
  },
});

test("license status displays enabled labels or a dash when none are enabled", () => {
  const render = (license) =>
    renderToStaticMarkup(createElement(exports.LicenseStatus, { license }));
  const html = render({ active: true, copyleft: false, osiApproved: true });
  assert.match(html, /active/);
  assert.match(html, /osiApproved/);
  assert.doesNotMatch(html, /copyleft/);
  assert.equal(
    render({ active: false, copyleft: false, osiApproved: false }),
    "-",
  );
});
