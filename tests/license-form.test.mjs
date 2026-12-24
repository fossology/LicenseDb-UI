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
class FakeApiError extends Error {
  constructor(message) {
    super();
    this.backendMessage = message;
  }
}

async function renderForm({
  text = "",
  similarity = {},
  license,
  id,
  fields = [],
  obligations = [],
  obligationsError = false,
  configError = false,
  saveError = null,
  clipboardWrite = async () => {},
  draft,
} = {}) {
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
  const similarSource = await readFile(
    new URL("../components/similar-licenses.tsx", import.meta.url),
    "utf8",
  );
  const similarOutput = ts.transpileModule(similarSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  const similarExports = {};
  const queries = [];
  const saved = [];
  const submitted = [];
  const stateUpdates = [];
  let mutation;
  let submitForm;
  let textarea;
  let copyButton;
  let compareButton;
  let pickerProps;
  let draftSaved;
  let destination;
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
  class FakeFormData {
    constructor(values) {
      this.values = Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          Array.isArray(value) ? [...value] : value,
        ]),
      );
    }
    get(key) {
      return this.values[key] ?? null;
    }
    getAll(key) {
      return this.values[key] ?? [];
    }
    has(key) {
      return key in this.values;
    }
  }
  const runtime = require("react/jsx-runtime");
  function capture(type, props, key, create) {
    if (type === "form") submitForm = props;
    if (type === "textarea" && props.name === "text") textarea = props;
    if (props["aria-label"] === "copyLicenseId") copyButton = props;
    if (type === "button" && props.className?.includes("border-license-risk"))
      compareButton = props;
    if (type === require("@base-ui/react/combobox").Combobox.Root)
      pickerProps = props;
    return create(type, props, key);
  }
  const sandbox = {
    exports: similarExports,
    HTMLTextAreaElement: TextArea,
    navigator: { clipboard: { writeText: clipboardWrite } },
    FormData: FakeFormData,
    URLSearchParams,
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx: (type, props, key) => capture(type, props, key, runtime.jsx),
          jsxs: (type, props, key) => capture(type, props, key, runtime.jsxs),
        };
      if (name === "react")
        return {
          useState: (value) => {
            const initial = typeof value === "function" ? value() : value;
            return [
              typeof initial === "string" && !draft ? text : initial,
              (next) => stateUpdates.push(next),
            ];
          },
          useEffect: () => {},
        };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (options) => {
            queries.push(options);
            if (options.queryKey[0] === "license-similarity") return similarity;
            if (options.queryKey[0] === "external-ref")
              return {
                data: fields,
                isError: configError,
              };
            if (options.queryKey[0] === "obligations")
              return {
                data: obligations,
                isError: obligationsError,
              };
            return { isLoading: false, isError: false, data: license };
          },
          useMutation: (options) => {
            mutation = {
              ...options,
              mutationFn: (values) =>
                options.mutationFn(
                  values instanceof FakeFormData
                    ? values
                    : new FakeFormData(values),
                ),
            };
            return {
              isPending: false,
              isError: Boolean(saveError),
              error: saveError,
              mutate: (form) => submitted.push(form),
            };
          },
          useQueryClient: () => ({
            getQueryData: () => draft,
            setQueryDefaults: () => {},
            setQueryData: (key, value) => {
              draftSaved = { key: Array.from(key), ...value };
            },
            removeQueries: () => {},
          }),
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
      if (name === "@/components/license-loading")
        return { LicenseLoading: () => null };
      if (name === "@/components/similar-licenses") return similarExports;
      if (name === "@/lib/licenses-client")
        return { saveLicense: async (...args) => saved.push(args) };
      if (name === "@/lib/external-ref-config")
        return { getLicenseExternalFields: () => {} };
      if (name === "@/lib/api") return { ApiError: FakeApiError };
      if (name === "@/i18n/navigation")
        return {
          Link: ({ children }) => createElement("a", null, children),
          useRouter: () => ({ push: (url) => (destination = url) }),
        };
      return require(name);
    },
  };
  runInNewContext(similarOutput, sandbox);
  sandbox.exports = exports;
  runInNewContext(outputText, sandbox);

  return {
    html: renderToStaticMarkup(createElement(exports.LicenseForm, { id })),
    queries,
    mutation,
    saved,
    submitted,
    submitForm,
    textarea,
    TextArea,
    copyButton,
    compareButton,
    pickerProps,
    get draftSaved() {
      return draftSaved;
    },
    get destination() {
      return destination;
    },
    stateUpdates,
  };
}

test("editing exposes the read-only ID and reports clipboard success or failure", async () => {
  let copied;
  const form = await renderForm({
    id: "license-id",
    license: { id: "license-id", text: "" },
    clipboardWrite: async (value) => {
      copied = value;
    },
  });
  assert.match(form.html, /id="license-id"[^>]*readOnly=""/);
  assert.match(form.html, /value="license-id"/);
  await form.copyButton.onClick();
  assert.equal(copied, "license-id");
  assert.equal(form.stateUpdates.at(-1), "copied");

  const failure = await renderForm({
    id: "license-id",
    license: { id: "license-id", text: "" },
    clipboardWrite: async () => {
      throw new Error("Clipboard unavailable");
    },
  });
  await failure.copyButton.onClick();
  assert.equal(failure.stateUpdates.at(-1), "error");
  const create = await renderForm();
  assert.equal(create.copyButton, undefined);
});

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

test("submit snapshots field values before the form is disabled", async () => {
  const form = await renderForm();
  const text = new form.TextArea("license text");
  const currentTarget = {
    elements: { namedItem: () => text },
    text: text.value,
    shortname: "before",
    risk: "2",
    text_updatable: "on",
  };
  form.submitForm.onSubmit({ preventDefault() {}, currentTarget });
  currentTarget.shortname = "after";
  delete currentTarget.text_updatable;
  await form.mutation.mutationFn(form.submitted[0]);
  assert.equal(form.saved[0][2].shortname, "before");
  assert.equal(form.saved[0][2].text_updatable, true);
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

test("saving retains inactive obligation IDs and submits configured fields", async () => {
  const form = await renderForm({
    id: "1",
    license: {
      id: "1",
      text: "text",
      obligationIds: ["active", "inactive"],
      externalRef: { suffix: "old" },
    },
    fields: [
      {
        name: "suffix",
        label: "Suffix",
        type: "string",
        componentType: "input",
      },
      {
        name: "enabled",
        label: "Enabled",
        type: "boolean",
        componentType: "checkbox",
      },
    ],
    obligations: [{ id: "active", type: "OBLIGATION", topic: "Notice" }],
  });
  assert.match(form.html, /Suffix/);
  assert.match(form.html, /Notice/);
  assert.match(form.html, /name="obligations" value="active"/);
  await form.mutation.mutationFn({
    text: "text",
    risk: "2",
    obligations: ["active"],
    "external_ref.suffix": "new",
    "external_ref.enabled": "on",
    text_updatable: "on",
  });
  const payload = JSON.parse(JSON.stringify(form.saved[0][2]));
  assert.deepEqual(payload.obligation_ids, ["active", "inactive"]);
  assert.deepEqual(payload.external_ref, { suffix: "new", enabled: true });
  assert.equal(payload.text_updatable, true);

  const unavailable = await renderForm({ obligationsError: true });
  await unavailable.mutation.mutationFn({ text: "text", risk: "2" });
  assert.equal("obligation_ids" in unavailable.saved[0][2], false);
  assert.match(unavailable.html, /obligationsError/);
});

test("extension edits preserve unset fields and submit changed values", async () => {
  const fields = [
    {
      name: "acknowledgement",
      label: "Acknowledgement",
      type: "string",
      componentType: "textarea",
    },
    {
      name: "enabled",
      label: "Enabled",
      type: "boolean",
      componentType: "checkbox",
    },
    { name: "count", label: "Count", type: "int", componentType: "input" },
  ];
  const form = await renderForm({
    id: "1",
    license: {
      id: "1",
      text: "text",
      obligationIds: [],
      externalRef: { acknowledgement: "old", enabled: null, count: null },
    },
    fields,
  });
  assert.match(form.html, /<textarea[^>]*name="external_ref.acknowledgement"/);
  await form.mutation.mutationFn({
    text: "text",
    risk: "2",
    source: "manual",
    text_updatable: "on",
    "external_ref.acknowledgement": "new",
    "external_ref.count": "",
  });
  const payload = JSON.parse(JSON.stringify(form.saved[0][2]));
  assert.deepEqual(payload.external_ref, { acknowledgement: "new" });
  assert.equal(payload.source, "manual");
  assert.equal(payload.text_updatable, true);

  await form.mutation.mutationFn({
    text: "text",
    risk: "2",
    "external_ref.acknowledgement": "old",
    "external_ref.enabled": "on",
    "external_ref.count": "3",
  });
  assert.deepEqual(JSON.parse(JSON.stringify(form.saved[1][2].external_ref)), {
    enabled: true,
    count: 3,
  });

  await assert.rejects(
    form.mutation.mutationFn({
      text: "text",
      "external_ref.count": "1.5",
    }),
    /Invalid external reference integer/,
  );
});

test("backend save failures are displayed prominently and configuration failures block saving", async () => {
  const failed = await renderForm({
    saveError: new FakeApiError("Text is not updatable"),
  });
  assert.match(failed.html, /role="alert"[^>]*>[\s\S]*Text is not updatable/);
  const configFailure = await renderForm({ configError: true });
  assert.match(configFailure.html, /externalFieldsError/);
  await assert.rejects(
    configFailure.mutation.mutationFn({ text: "text" }),
    /configuration is unavailable/,
  );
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
  assert.match(matches.html, /Example \(1\)/);
  assert.match(matches.html, /title="Example \(1\)"/);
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

test("similarity results exclude the current license and retain the strongest matches", async () => {
  const form = await renderForm({
    id: "current",
    license: { id: "current", text: "", externalRef: {}, obligationIds: [] },
    text: "a".repeat(80),
    similarity: {
      isSuccess: true,
      data: [
        { id: "current", shortname: "Self", similarity: 1 },
        { id: "low", shortname: "Below threshold", similarity: 0.6 },
        { id: "third", shortname: "Third", similarity: 0.72 },
        { id: "best", shortname: "Best", similarity: 0.95 },
        { id: "second", shortname: "Second", similarity: 0.8 },
      ],
    },
  });
  assert.match(form.html, /Best \(best\)/);
  assert.match(form.html, /Second \(second\)/);
  assert.doesNotMatch(
    form.html,
    /Self \(current\)|Below threshold|Third \(third\)/,
  );
  assert.ok(
    form.html.indexOf("Best (best)") < form.html.indexOf("Second (second)"),
  );
});

test("similarity comparison preserves the unsaved form and uses only IDs in the URL", async () => {
  const text = "draft license text ".repeat(5);
  const form = await renderForm({
    text,
    similarity: {
      isSuccess: true,
      data: [{ id: "match/1", shortname: "Match", similarity: 0.9 }],
    },
  });
  form.compareButton.onClick({
    currentTarget: {
      form: { shortname: "Draft name", text, risk: "2", active: "on" },
    },
  });
  assert.deepEqual(form.draftSaved.key, ["license-form-draft", "new"]);
  assert.equal(form.draftSaved.values.get("text"), text);
  assert.equal(form.draftSaved.values.get("shortname"), "Draft name");
  assert.match(form.destination, /draft=new/);
  assert.match(form.destination, /second=match%2F1/);
  assert.doesNotMatch(form.destination, /draft\+license\+text/);

  const restored = await renderForm({
    draft: form.draftSaved,
  });
  assert.match(restored.html, /name="shortname"[^>]*value="Draft name"/);
  assert.match(restored.html, /name="text"[^>]*>draft license text/);
});

test("editing restores draft controls and obligation selections after comparison", async () => {
  const text = "changed text ".repeat(8);
  const license = {
    id: "original-id",
    text: "saved text",
    obligationIds: ["visible", "inactive"],
    externalRef: { suffix: "old", unconfigured: "keep" },
    createdBy: "Author",
    addDate: "2026-01-01",
  };
  const fields = [
    { name: "suffix", label: "Suffix", type: "string", componentType: "input" },
  ];
  const obligations = [{ id: "visible", type: "NOTICE", topic: "Notice" }];
  const form = await renderForm({
    id: license.id,
    license,
    text,
    fields,
    obligations,
    similarity: {
      isSuccess: true,
      data: [{ id: "match-id", shortname: "Match", similarity: 0.9 }],
    },
  });
  form.compareButton.onClick({
    currentTarget: {
      form: {
        shortname: "Edited",
        text,
        notes: "Unsaved note",
        risk: "3",
        "external_ref.suffix": "changed",
      },
    },
  });
  assert.deepEqual(Array.from(form.draftSaved.obligationIds), [
    "visible",
    "inactive",
  ]);
  assert.deepEqual(
    { ...form.draftSaved.externalRef },
    { suffix: "old", unconfigured: "keep" },
  );
  assert.equal(form.draftSaved.externalFields[0].name, "suffix");
  assert.equal(form.draftSaved.createdBy, "Author");
  assert.equal(form.draftSaved.addDate, "2026-01-01");
  assert.match(form.destination, /draft=original-id/);
  const restored = await renderForm({
    id: license.id,
    license,
    fields,
    obligations,
    draft: form.draftSaved,
  });
  assert.match(restored.html, /name="notes"[^>]*value="Unsaved note"/);
  assert.match(restored.html, /name="external_ref.suffix"[^>]*value="changed"/);
  assert.match(restored.html, /name="obligations" value="visible"/);
  assert.match(restored.html, /<option value="3" selected="">/);

  const configFailure = await renderForm({
    text,
    configError: true,
    similarity: {
      isSuccess: true,
      data: [{ id: "match-id", shortname: "Match", similarity: 0.9 }],
    },
  });
  assert.equal(configFailure.compareButton.disabled, true);
});

test("obligation dropdown preserves unavailable IDs while changing visible selections", async () => {
  const active = { id: "active", type: "NOTICE", topic: "Attribution" };
  const next = { id: "next", type: "DISCLOSE", topic: "Source code" };
  const form = await renderForm({
    id: "1",
    license: { id: "1", text: "", obligationIds: ["active", "inactive"] },
    obligations: [active, next],
  });
  assert.equal(form.pickerProps.multiple, true);
  assert.equal(
    form.pickerProps.itemToStringLabel(next),
    "DISCLOSE: Source code (next)",
  );
  form.pickerProps.onValueChange([next]);
  assert.deepEqual(Array.from(form.stateUpdates.at(-1)), ["next", "inactive"]);

  let cancelled = false;
  form.pickerProps.onOpenChange(false, {
    reason: "item-press",
    cancel: () => (cancelled = true),
  });
  assert.equal(cancelled, true);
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
