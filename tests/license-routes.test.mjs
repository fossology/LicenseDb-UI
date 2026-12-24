// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement, Suspense } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);

async function loadComponent(path, mocks) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require: (name) => mocks[name] ?? require(name),
  });
  return exports;
}

for (const { route, component, name, edit } of [
  {
    route: "../app/[locale]/(app)/licenses/[id]/edit/page.tsx",
    component: "@/components/license-form",
    name: "LicenseForm",
    edit: true,
  },
  {
    route: "../app/[locale]/(app)/licenses/[id]/page.tsx",
    component: "@/components/license-details",
    name: "LicenseDetails",
    edit: false,
  },
]) {
  test(`${name} route waits for its ID inside Suspense`, async () => {
    const target = () => null;
    const loading = () => null;
    const { default: Page } = await loadComponent(route, {
      [component]: { [name]: target },
      "@/components/license-loading": { LicenseLoading: loading },
    });
    let resolveParams;
    const params = new Promise((resolve) => {
      resolveParams = resolve;
    });
    const page = Page({ params });
    assert.equal(page.type, Suspense);
    assert.equal(page.props.fallback.type, loading);
    assert.equal(page.props.fallback.props.edit, edit);
    const child = page.props.children;
    assert.equal(child.props.params, params);

    const result = child.type(child.props);
    resolveParams({ id: "license-123" });
    const rendered = await result;
    assert.equal(rendered.type, target);
    assert.equal(rendered.props.id, "license-123");
  });
}

test("license loading state shows the localized page heading and status", async () => {
  const { LicenseLoading } = await loadComponent(
    "../components/license-loading.tsx",
    {
      "next-intl": {
        useTranslations: (namespace) => (key) => `${namespace}.${key}`,
      },
    },
  );
  for (const [edit, title, loading] of [
    [true, "LicenseForm.editTitle", "LicenseForm.loading"],
    [false, "LicenseDetails.title", "LicenseDetails.loading"],
  ]) {
    const html = renderToStaticMarkup(createElement(LicenseLoading, { edit }));
    assert.ok(html.includes(title));
    assert.ok(html.includes(loading));
    assert.match(html, /role="status"/);
  }
});
