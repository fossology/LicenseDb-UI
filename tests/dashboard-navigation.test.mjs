// SPDX-FileCopyrightText: 2026 FOSSology contributors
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

test("dashboard shows all counts and only links to existing sections", async () => {
  const source = await readFile(
    new URL("../components/dashboard.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  const mocks = {
    "next-intl": { useLocale: () => "en", useTranslations: () => (key) => key },
    "next/link": { default: "a" },
    "@/i18n/navigation": { useRouter: () => ({}), Link: "a" },
    "@/components/recent-changes": { RecentChanges: () => null },
    "@/components/ui/local-icon": { LocalIcon: () => null },
  };
  runInNewContext(outputText, {
    exports,
    require: (name) =>
      mocks[name] ??
      require(name.startsWith("@/") ? `../${name.slice(2)}.ts` : name),
  });
  const data = {
    licensesCount: 42,
    obligationsCount: 13,
    usersCount: 7,
    monthlyLicenseChangesCount: 0,
    recentChanges: [],
    riskLicenseFrequency: [],
  };
  const html = renderToStaticMarkup(createElement(exports.Dashboard, { data }));
  for (const count of [42, 13, 7, 0]) {
    assert.ok(html.includes(`>${count}<`), `Missing count: ${count}`);
  }
  const ids = new Set(Array.from(html.matchAll(/ id="([^"]+)"/g), (m) => m[1]));
  const targets = Array.from(html.matchAll(/ href="#([^"]*)"/g), (m) => m[1]);
  assert.deepEqual(
    targets.filter((target) => !ids.has(target)),
    [],
  );
});
