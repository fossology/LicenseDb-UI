// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/obligations-table.tsx", import.meta.url),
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
    if (name === "react") return { useMemo: (build) => build() };
    if (name === "next-intl") return { useTranslations: () => (key) => key };
    if (name === "@/components/ui/data-table")
      return { DataTable: "DataTable", features: {} };
    if (name === "@/components/ui/button") return { Button: "Button" };
    if (name === "@/components/ui/local-icon")
      return { LocalIcon: "LocalIcon" };
    if (name === "@/components/obligation-classification")
      return { ObligationClassification: "Classification" };
    if (name === "@/i18n/navigation") return { Link: "Link" };
    return require(name);
  },
});

test("obligation table uses the shared table without premature sort controls", () => {
  const obligation = { id: "a/b", topic: "Topic", text: "Text" };
  let deleted;
  const result = exports.ObligationsTable({
    obligations: [obligation],
    classifications: [],
    emptyMessage: "empty",
    deleting: false,
    onDelete: (item) => (deleted = item),
  });
  assert.equal(result.type, "DataTable");
  assert.equal(result.props.columns[0].header, "obligation");
  const row = { original: obligation };
  assert.equal(
    result.props.columns[0].cell({ row }).props.href,
    "/obligations/a%2Fb",
  );
  const actions = result.props.columns.at(-1).cell({ row }).props.children;
  assert.equal(actions[0].props["aria-label"], "editObligation");
  assert.equal(actions[1].props["aria-label"], "deleteObligation");
  assert.equal(actions[0].props.children.props.size, 24);
  assert.equal(actions[1].props.children.props.size, 24);
  assert.match(actions[0].props.className, /size-10/);
  assert.match(actions[1].props.className, /size-10/);
  actions[1].props.onClick();
  assert.equal(deleted, obligation);
});
