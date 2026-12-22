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

async function renderForm({ text = "", similarity = {} } = {}) {
  const source = await readFile(
    new URL("../components/license-form.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  const queries = [];
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react")
        return {
          useState: (value) => [
            typeof value === "string" ? text : value,
            () => {},
          ],
          useEffect: () => {},
        };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (options) => {
            queries.push(options);
            return options.queryKey[0] === "license-similarity"
              ? similarity
              : { isLoading: false, isError: false };
          },
          useMutation: () => ({ isPending: false, isError: false }),
          useQueryClient: () => ({}),
        };
      if (name === "@/components/ui/button")
        return {
          Button: ({ children }) => createElement("button", null, children),
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "https://backend.example" };
      if (name === "@/lib/licenses-client") return {};
      if (name === "@/i18n/navigation")
        return {
          Link: ({ children }) => createElement("a", null, children),
          useRouter: () => ({}),
        };
      return require(name);
    },
  });

  return {
    html: renderToStaticMarkup(createElement(exports.LicenseForm, {})),
    queries,
  };
}

test("required license labels keep their markers with the field names", async () => {
  const { html } = await renderForm();
  const labels = Array.from(
    html.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/g),
    (match) => match[0],
  );
  for (const [field, text] of [
    ["shortname", "shortName"],
    ["spdx_id", "spdxId"],
    ["text", "text"],
    ["fullname", "fullName"],
    ["risk", "risk"],
  ]) {
    const label = labels.find((item) => item.includes(`name="${field}"`));
    assert.ok(label, `missing label for ${field}`);
    assert.match(
      label,
      new RegExp(
        `<span>${text}<span aria-hidden="true"[^>]*>\\*</span></span>`,
      ),
    );
    assert.match(label, /required=""/);
  }
});

test("similarity section prompts for text and reports progress without a false no-match", async () => {
  const initial = await renderForm();
  assert.match(initial.html, /similarLicenses/);
  assert.match(initial.html, /similarityPrompt/);
  assert.doesNotMatch(initial.html, /noSimilarLicenses/);
  assert.equal(
    initial.queries.find((query) => query.queryKey[0] === "license-similarity")
      .enabled,
    false,
  );

  const checking = await renderForm({
    text: "a".repeat(80),
    similarity: { isFetching: true },
  });
  assert.equal(
    checking.queries.find((query) => query.queryKey[0] === "license-similarity")
      .enabled,
    true,
  );
  assert.match(checking.html, /similarityChecking/);
  assert.doesNotMatch(checking.html, /noSimilarLicenses/);
});

test("similarity section displays matches, empty results and errors", async () => {
  const text = "a".repeat(80);
  const matches = await renderForm({
    text,
    similarity: {
      isSuccess: true,
      data: [{ id: "1", shortname: "Example", similarity: 0.96 }],
    },
  });
  assert.match(matches.html, /Example/);
  assert.match(matches.html, /96%/);
  assert.doesNotMatch(matches.html, /noSimilarLicenses/);

  const empty = await renderForm({
    text,
    similarity: { isSuccess: true, data: [] },
  });
  assert.match(empty.html, /noSimilarLicenses/);

  const failure = await renderForm({ text, similarity: { isError: true } });
  assert.match(failure.html, /similarityError/);
  assert.doesNotMatch(failure.html, /noSimilarLicenses/);
});
