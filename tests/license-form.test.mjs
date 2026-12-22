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

async function renderForm({ text = "", similarity = {}, license, id } = {}) {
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
  const saved = [];
  const submitted = [];
  let mutation;
  let submitForm;
  let textarea;
  class TextArea {
    constructor(value) {
      this.value = value;
      this.message = "";
      this.reported = false;
    }
    setCustomValidity(message) {
      this.message = message;
    }
    reportValidity() {
      this.reported = true;
    }
  }
  const runtime = require("react/jsx-runtime");
  function capture(type, props, key, create) {
    if (type === "form") submitForm = props;
    if (type === "textarea" && props.name === "text") textarea = props;
    return create(type, props, key);
  }
  runInNewContext(outputText, {
    exports,
    HTMLTextAreaElement: TextArea,
    FormData: class {
      constructor(values) {
        this.values = values;
      }
      get(key) {
        return this.values[key] ?? null;
      }
      has(key) {
        return key in this.values;
      }
    },
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx: (type, props, key) => capture(type, props, key, runtime.jsx),
          jsxs: (type, props, key) => capture(type, props, key, runtime.jsxs),
        };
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
              : { isLoading: false, isError: false, data: license };
          },
          useMutation: (options) => {
            mutation = options;
            return {
              isPending: false,
              isError: false,
              mutate: (form) => submitted.push(form),
            };
          },
          useQueryClient: () => ({}),
        };
      if (name === "@/hooks/use-debounced-value")
        return { useDebouncedValue: (value) => value };
      if (name === "@/components/ui/button")
        return {
          Button: ({ children }) => createElement("button", null, children),
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "https://backend.example" };
      if (name === "@/lib/licenses-client")
        return { saveLicense: async (...args) => saved.push(args) };
      if (name === "@/i18n/navigation")
        return {
          Link: ({ children }) => createElement("a", null, children),
          useRouter: () => ({}),
        };
      return require(name);
    },
  });

  return {
    html: renderToStaticMarkup(createElement(exports.LicenseForm, { id })),
    queries,
    mutation,
    saved,
    submitted,
    submitForm,
    textarea,
    TextArea,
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

test("whitespace-only license text is rejected without changing valid text", async () => {
  const form = await renderForm();
  const text = new form.TextArea(" \n ");
  const currentTarget = { elements: { namedItem: () => text } };
  form.submitForm.onSubmit({ preventDefault() {}, currentTarget });
  assert.equal(text.message, "textRequired");
  assert.equal(text.reported, true);
  assert.equal(form.submitted.length, 0);

  text.value = "\n text \n";
  form.textarea.onChange({ currentTarget: text });
  assert.equal(text.message, "");
  form.submitForm.onSubmit({ preventDefault() {}, currentTarget });
  assert.equal(form.submitted.length, 1);
});

test("saving preserves license text whitespace and unchanged original line endings", async () => {
  const formValues = {
    shortname: "  MIT  ",
    spdx_id: " MIT ",
    fullname: " MIT License ",
    text: "\n  first line\n\nlast line  \n",
    risk: "2",
  };
  const create = await renderForm();
  await create.mutation.mutationFn(formValues);
  assert.equal(create.saved[0][2].text, formValues.text);
  assert.equal(create.saved[0][2].shortname, "MIT");

  const original = "\r\n  first line\r\n\r\nlast line  \r\n";
  const edit = await renderForm({
    id: "1",
    license: { id: "1", text: original },
  });
  await edit.mutation.mutationFn(formValues);
  assert.equal(edit.saved[0][2].text, original);

  await edit.mutation.mutationFn({ ...formValues, text: "\n  changed  \n" });
  assert.equal(edit.saved[1][2].text, "\n  changed  \n");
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
  assert.match(
    matches.html,
    /class="[^"]*bg-license-risk-green text-white[^"]*">strongMatch<\/span>/,
  );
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

test("license badge colors meet normal-text contrast requirements", async () => {
  const css = await readFile(
    new URL("../app/globals.css", import.meta.url),
    "utf8",
  );
  function color(name) {
    const match = css.match(
      new RegExp(`--color-${name}:\\s*(#[\\da-f]{6});`, "i"),
    );
    assert.ok(match, `missing color token ${name}`);
    return match[1];
  }
  function luminance(hex) {
    const channels = hex.match(/[\da-f]{2}/gi).map((part) => {
      const value = parseInt(part, 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }
  function contrast(first, second) {
    const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  }
  assert.ok(contrast("#ffffff", color("license-risk-green")) >= 4.5);
  assert.ok(contrast(color("ldb-dark"), color("license-risk-orange")) >= 4.5);
});
