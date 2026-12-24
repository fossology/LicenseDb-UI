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
  new URL("../components/obligation-similarity.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderSimilarity({
  text = "a".repeat(45),
  debounced = text,
  query = {},
  excludeId = "current",
} = {}) {
  const exports = {};
  let options;
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (value) => {
            options = value;
            return query;
          },
        };
      if (name === "@/components/obligation-api-provider")
        return { useObligationApiUrl: () => "https://backend.example" };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/ui/similarity-score")
        return { SimilarityScore: ({ score }) => createElement("span", null, `${score}%`) };
      if (name === "@/hooks/use-debounced-value")
        return { useDebouncedValue: () => debounced };
      if (name === "@/lib/obligations-client") return {};
      return require(name);
    },
  });
  return {
    html: renderToStaticMarkup(
      createElement(exports.ObligationSimilarity, { text, excludeId }),
    ),
    options,
  };
}

test("similarity avoids stale results and does not report empty during loading or failure", () => {
  const short = renderSimilarity({ text: "short" });
  assert.equal(short.options.enabled, false);
  assert.match(short.html, /similarityPrompt/);
  const changing = renderSimilarity({
    debounced: "old",
    query: { isSuccess: true, data: [] },
  });
  assert.equal(changing.options.enabled, false);
  assert.match(changing.html, /similarityChecking/);
  assert.doesNotMatch(changing.html, /noSimilar/);
  assert.match(
    renderSimilarity({ query: { isFetching: true } }).html,
    /similarityChecking/,
  );
  const error = renderSimilarity({ query: { isError: true } });
  assert.match(error.html, /role="alert"/);
  assert.doesNotMatch(error.html, /noSimilar/);
});

test("similarity excludes the current obligation and displays real match scores", () => {
  const current = {
    id: "current",
    topic: "Current",
    text: "current",
    similarity: 1,
  };
  const empty = renderSimilarity({
    query: { isSuccess: true, data: [current] },
  });
  assert.match(empty.html, /noSimilar/);
  const matches = renderSimilarity({
    query: {
      isSuccess: true,
      data: [
        current,
        {
          id: "strong",
          topic: "Strong",
          text: "description",
          similarity: 0.96,
        },
        { id: "partial", topic: "Partial", text: "", similarity: 0.75 },
      ],
    },
  });
  assert.doesNotMatch(matches.html, /Current/);
  assert.match(matches.html, /Strong/);
  assert.match(matches.html, /96%/);
  assert.match(matches.html, /strongMatch/);
  assert.match(matches.html, /partialMatch/);
});
