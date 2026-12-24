// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { createDiff } from "../lib/diff-viewer.ts";

function text(lines) {
  return lines
    .map((line) => line.parts.map((part) => part.value).join(""))
    .join("\n");
}

test("word differences preserve both versions and whitespace", () => {
  const before = "first line\nold words\n";
  const after = "first line\nnew words\n";
  const result = createDiff(before, after);
  assert.equal(text(result.oldLines), before);
  assert.equal(text(result.newLines), after);
  assert.equal(result.removed, 1);
  assert.equal(result.added, 1);
  assert.equal(
    result.oldLines[1].parts.find((part) => part.changed).value,
    "old",
  );
  assert.equal(
    result.newLines[1].parts.find((part) => part.changed).value,
    "new",
  );
});

test("diff handles empty, unchanged, multiline, and JSON values", () => {
  assert.deepEqual(createDiff("", ""), {
    oldLines: [],
    newLines: [],
    removed: 0,
    added: 0,
  });
  const unchanged = createDiff("same", "same");
  assert.equal(unchanged.added, 0);
  assert.equal(unchanged.removed, 0);
  const addition = createDiff(undefined, "one\ntwo");
  assert.equal(addition.added, 2);
  assert.equal(addition.oldLines.length, 0);
  const objects = createDiff({ value: 1 }, { value: 2 });
  assert.equal(text(objects.oldLines), JSON.stringify({ value: 1 }, null, 2));
  assert.equal(text(objects.newLines), JSON.stringify({ value: 2 }, null, 2));
});

test("viewer renders independent open sections with escaped highlighted text", async () => {
  const source = await readFile(
    new URL("../components/diff-viewer.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  const require = createRequire(import.meta.url);
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/lib/diff-viewer") return { createDiff };
      return require(name);
    },
  });
  const html = renderToStaticMarkup(
    createElement(exports.DiffViewer, {
      changes: [
        {
          fieldName: "Text",
          fieldValueOld: "old value",
          fieldValueNew: "<new> value",
        },
        { fieldName: "Other", fieldValueOld: "same", fieldValueNew: "same" },
      ],
    }),
  );
  assert.equal((html.match(/<details open=""/g) ?? []).length, 2);
  assert.match(html, /bg-orange-200/);
  assert.match(html, /bg-green-200/);
  assert.match(html, /&lt;/);
  assert.doesNotMatch(html, /<new>/);
  assert.match(html, /aria-label="comparison"/);
  const labeledHtml = renderToStaticMarkup(
    createElement(exports.DiffViewer, {
      changes: [
        { fieldName: "Text", fieldValueOld: "old", fieldValueNew: "new" },
      ],
      oldLabel: "First license",
      newLabel: "Second license",
    }),
  );
  assert.match(labeledHtml, /aria-label="First license"/);
  assert.match(labeledHtml, /aria-label="Second license"/);
});
