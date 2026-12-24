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
  new URL("../components/obligation-settings-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderSettings(mutation) {
  const exports = {};
  let notice;
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "next-intl")
        return {
          useTranslations: () => (key, values) =>
            `${key}:${JSON.stringify(values)}`,
        };
      if (name === "@tanstack/react-query")
        return {
          useQuery: () => ({
            data: { type: [], category: [], classification: [] },
          }),
          useMutation: () => mutation,
          useQueryClient: () => ({}),
        };
      if (name === "@/components/obligation-api-provider")
        return { useObligationApiUrl: () => "https://backend.example" };
      if (name === "@/components/obligation-settings-section")
        return { ObligationSettingsSection: () => null };
      if (name === "@/components/ui/notice")
        return {
          Notice: (props) => {
            notice = props;
            return null;
          },
        };
      if (name === "@/lib/obligations-client") return {};
      return require(name);
    },
  });
  renderToStaticMarkup(createElement(exports.ObligationSettingsPage));
  return notice;
}

test("settings show dismissible success and error notices for actual mutation results", () => {
  let closed = false;
  const variables = { method: "POST", kind: "type", value: "Sample" };
  assert.equal(renderSettings({ variables, isPending: true }), undefined);
  const success = renderSettings({
    variables,
    isSuccess: true,
    reset: () => {
      closed = true;
    },
  });
  assert.equal(success.kind, "success");
  assert.match(success.title, /^createdTitle:/);
  assert.match(success.description, /Sample/);
  success.onClose();
  assert.equal(closed, true);

  const error = renderSettings({
    variables: { ...variables, method: "DELETE" },
    isError: true,
  });
  assert.equal(error.kind, "error");
  assert.match(error.title, /^removeErrorTitle:/);
  assert.match(error.description, /Sample/);
});
