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
const source = await readFile(new URL("../components/ui/similarity-score.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const exports = {};
runInNewContext(outputText, { exports, require });

test("ring length represents the shown percentage, including endpoints", () => {
  for (const [score, dash] of [[0, "0 100"], [96, "96 4"], [100, "100 0"]]) {
    const html = renderToStaticMarkup(createElement(exports.SimilarityScore, { score, strong: score >= 85 }));
    assert.ok(html.includes(`stroke-dasharray="${dash}"`));
    assert.ok(html.includes(`${score}%`));
    assert.match(html, /aria-hidden="true"/);
  }
});
