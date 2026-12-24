// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { createDiff } from "../lib/diff-viewer.ts";

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/compare-licenses-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const viewerSource = await readFile(
  new URL("../components/diff-viewer.tsx", import.meta.url),
  "utf8",
);
const viewerOutput = ts.transpileModule(viewerSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const viewer = {};
runInNewContext(viewerOutput, {
  exports: viewer,
  require(name) {
    if (name === "next-intl") return { useTranslations: () => (key) => key };
    if (name === "@/components/ui/local-icon") return { LocalIcon: () => null };
    if (name === "@/lib/diff-viewer") return { createDiff };
    return require(name);
  },
});

function renderCompare({
  first = null,
  second = null,
  firstId = null,
  secondId = null,
  draftId = null,
  draft,
  pickerOpen = false,
  search = "",
  previews = [],
  externalFields = [],
  externalFieldsError = false,
} = {}) {
  const states = [
    pickerOpen ? 1 : null,
    first?.id ?? null,
    secondId ? null : (second?.id ?? null),
    search,
    null,
  ];
  const queries = [];
  const effects = [];
  const updates = [];
  const diffs = [];
  const dialog = {
    open: false,
    showModal() {
      this.open = true;
    },
  };
  const searchInput = {
    focused: false,
    focus() {
      this.focused = true;
    },
  };
  let refIndex = 0;
  let dialogProps;
  let stateIndex = 0;
  const exports = {};
  const runtime = require("react/jsx-runtime");
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react/jsx-runtime")
        return {
          ...runtime,
          jsx: (type, props, key) => {
            if (type === "dialog") dialogProps = props;
            return runtime.jsx(type, props, key);
          },
        };
      if (name === "react")
        return {
          useState: () => {
            const index = stateIndex++;
            return [states[index], (value) => updates.push([index, value])];
          },
          useRef: () => ({ current: refIndex++ === 0 ? dialog : searchInput }),
          useEffect: (effect) => effects.push(effect),
        };
      if (name === "next-intl")
        return {
          useTranslations: () => (key, values) =>
            key === "externalReferenceField"
              ? `externalReferenceField:${values.field}`
              : key === "licenseId"
                ? `licenseId:${values.id}`
                : key,
        };
      if (name === "next/navigation")
        return {
          useSearchParams: () => ({
            get: (name) =>
              ({ first: firstId, second: secondId, draft: draftId })[name] ??
              null,
          }),
        };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (options) => {
            queries.push(options);
            if (options.queryKey[0] === "licenses") return { data: previews };
            if (options.queryKey[0] === "external-ref")
              return {
                data: externalFieldsError ? undefined : externalFields,
                isError: externalFieldsError,
              };
            const license = [first, second].find(
              (item) => item?.id === options.queryKey[1],
            );
            return {
              data: license && {
                shortName: "",
                spdxId: "",
                fullName: "",
                text: "",
                url: "",
                notes: "",
                source: "",
                risk: null,
                copyleft: false,
                osiApproved: false,
                active: false,
                textUpdatable: false,
                obligationIds: [],
                externalRef: {},
                createdBy: null,
                addDate: null,
                ...license,
              },
            };
          },
          useQueryClient: () => ({ getQueryData: () => draft }),
        };
      if (name === "@/components/ui/button")
        return {
          Button: ({ children }) => createElement("button", null, children),
        };
      if (name === "@/components/ui/two-column-layout")
        return {
          TwoColumnLayout: ({ first, second }) =>
            createElement(Fragment, null, first, second),
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/diff-viewer")
        return {
          DiffViewer: (props) => {
            diffs.push(props);
            return createElement(viewer.DiffViewer, props);
          },
        };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "https://backend.example" };
      if (name === "@/hooks/use-debounced-value")
        return { useDebouncedValue: (value) => value };
      if (name === "@/lib/licenses-client") return {};
      if (name === "@/lib/external-ref-config") return {};
      return require(name);
    },
  });
  const html = renderToStaticMarkup(createElement(exports.CompareLicensesPage));
  return {
    html,
    queries,
    effects,
    updates,
    dialog,
    dialogProps,
    searchInput,
    diffs,
  };
}

test("comparison preloads previews and fetches only selected details", () => {
  const fromUrl = renderCompare({ firstId: "url-id" });
  assert.equal(fromUrl.queries.length, 4);
  assert.deepEqual(Array.from(fromUrl.queries[0].queryKey), [
    "licenses",
    "preview",
  ]);
  assert.deepEqual(Array.from(fromUrl.queries[1].queryKey), [
    "license",
    "url-id",
  ]);
  assert.equal(fromUrl.queries[1].enabled, true);
  assert.equal(fromUrl.queries[2].enabled, false);
  assert.equal(fromUrl.queries[3].enabled, false);

  const selected = renderCompare({
    firstId: "url-id",
    first: { id: "1", shortName: "First" },
    second: { id: "2", shortName: "Second" },
  });

  assert.equal(selected.queries.length, 4);
  assert.equal(selected.queries[1].enabled, true);
  assert.equal(selected.queries[2].enabled, true);
  assert.match(selected.html, /First/);
  assert.match(selected.html, /Second/);
  assert.match(selected.html, /licenseId:1/);
  assert.match(selected.html, /licenseId:2/);
});

test("comparison displays a draft and loads the selected saved license", () => {
  const values = new FormData();
  values.set("shortname", "Unsaved");
  values.set("text", "Unsaved license text");
  const page = renderCompare({
    draftId: "new",
    draft: {
      values,
      obligationIds: [],
      externalRef: {},
      externalFields: [],
      createdBy: null,
      addDate: null,
    },
    secondId: "saved-id",
    second: {
      id: "saved-id",
      shortName: "Saved",
      text: "Saved license text",
    },
  });
  assert.equal(page.queries[1].enabled, false);
  assert.deepEqual(Array.from(page.queries[2].queryKey), [
    "license",
    "saved-id",
  ]);
  assert.match(page.html, /unsavedDraft/);
  const textChange = page.diffs[0].changes.find(
    (change) => change.fieldName === "text",
  );
  assert.equal(textChange.fieldValueOld, "Unsaved license text");
  assert.equal(textChange.fieldValueNew, "Saved license text");
  assert.match(page.html, /bg-orange-200/);
  assert.match(page.html, /bg-green-200/);

  const missing = renderCompare({ draftId: "new", secondId: "saved-id" });
  assert.match(missing.html, /draftUnavailable/);
});

test("comparison highlights changed fields and identifies identical selections", () => {
  const first = {
    id: "1",
    shortName: "Example",
    text: "Permission is granted.",
    active: false,
    obligationIds: ["b", "a"],
  };
  const second = {
    ...first,
    id: "2",
    text: "Permission is not granted.",
    active: true,
    obligationIds: ["a", "b"],
  };
  const page = renderCompare({ first, second });
  const textChange = page.diffs[0].changes.find(
    (change) => change.fieldName === "text",
  );
  const activeChange = page.diffs[0].changes.find(
    (change) => change.fieldName === "active",
  );
  assert.equal(textChange.fieldValueOld, "Permission is granted.");
  assert.equal(textChange.fieldValueNew, "Permission is not granted.");
  assert.equal(activeChange.fieldValueOld, "no");
  assert.equal(activeChange.fieldValueNew, "yes");
  assert.ok(
    page.diffs[0].changes.some((change) => change.fieldName === "fullName"),
  );
  assert.match(page.html, /bg-orange-200/);
  assert.match(page.html, /bg-green-200/);
  assert.match(page.html, /aria-label="firstLicense"/);
  assert.match(page.html, /aria-label="secondLicense"/);

  const identical = renderCompare({
    first,
    second: { ...first, id: "2", obligationIds: ["a", "b"] },
  });
  assert.equal(identical.diffs.length, 1);
  assert.match(identical.html, /noDifferences/);
});

test("comparison includes configured and unconfigured external references", () => {
  const page = renderCompare({
    first: {
      id: "1",
      externalRef: {
        suffix: "old",
        enabled: false,
        extra: 0,
        empty: "",
        nil: null,
      },
      createdBy: "Alice",
      addDate: "2026-01-01",
    },
    second: {
      id: "2",
      externalRef: { suffix: "new", enabled: true, extra: 3, nil: "" },
      createdBy: "Bob",
      addDate: "2026-01-02",
    },
    externalFields: [
      { name: "suffix", label: "Suffix", type: "string" },
      { name: "enabled", label: "Enabled", type: "boolean" },
      { name: "unused", label: "Unused", type: "string" },
    ],
  });
  const changes = page.diffs[0].changes;
  const field = (name) => changes.find((change) => change.fieldName === name);
  assert.ok(
    field("externalReferenceField:Suffix"),
    changes.map((item) => item.fieldName).join(", "),
  );
  assert.equal(field("externalReferenceField:Suffix").fieldValueOld, '"old"');
  assert.equal(field("externalReferenceField:Suffix").fieldValueNew, '"new"');
  assert.equal(field("externalReferenceField:Enabled").fieldValueOld, "no");
  assert.equal(field("externalReferenceField:Enabled").fieldValueNew, "yes");
  assert.equal(field("externalReferenceField:extra").fieldValueOld, 0);
  assert.equal(field("externalReferenceField:extra").fieldValueNew, 3);
  assert.equal(field("externalReferenceField:empty").fieldValueOld, '""');
  assert.equal(
    field("externalReferenceField:empty").fieldValueNew,
    "notAvailable",
  );
  assert.equal(field("externalReferenceField:nil").fieldValueOld, null);
  assert.equal(field("externalReferenceField:nil").fieldValueNew, '""');
  assert.ok(field("externalReferenceField:Unused"));
  assert.equal(field("createdBy").fieldValueOld, "Alice");
  assert.equal(field("addDate").fieldValueNew, "2026-01-02");
});

test("draft comparison uses unsaved external fields and retains unconfigured values", () => {
  const values = new FormData();
  values.set("shortname", "Draft");
  values.set("text", "Draft text");
  values.set("external_ref.suffix", "unsaved");
  values.set("external_ref.count", "0");
  const externalFields = [
    { name: "suffix", label: "Suffix", type: "string" },
    { name: "enabled", label: "Enabled", type: "boolean" },
    { name: "count", label: "Count", type: "int" },
  ];
  const page = renderCompare({
    draftId: "edited-id",
    draft: {
      values,
      obligationIds: [],
      externalRef: { suffix: "saved", enabled: true, hidden: "preserved" },
      externalFields,
      createdBy: "Original author",
      addDate: "2026-01-01",
    },
    secondId: "other-id",
    second: {
      id: "other-id",
      externalRef: {
        suffix: "other",
        enabled: true,
        count: 2,
        hidden: "different",
      },
    },
    externalFields,
  });
  const changes = page.diffs[0].changes;
  const field = (name) => changes.find((change) => change.fieldName === name);
  assert.equal(
    field("externalReferenceField:Suffix").fieldValueOld,
    '"unsaved"',
  );
  assert.equal(field("externalReferenceField:Enabled").fieldValueOld, "no");
  assert.equal(field("externalReferenceField:Count").fieldValueOld, 0);
  assert.equal(
    field("externalReferenceField:hidden").fieldValueOld,
    '"preserved"',
  );
  assert.equal(field("createdBy").fieldValueOld, "Original author");
  assert.equal(field("addDate").fieldValueOld, "2026-01-01");
});

test("comparison reports unavailable field configuration without hiding backend values", () => {
  const page = renderCompare({
    first: { id: "1", externalRef: { custom: "first" } },
    second: { id: "2", externalRef: { custom: "second" } },
    externalFieldsError: true,
  });
  assert.match(page.html, /externalFieldsError/);
  assert.ok(
    page.diffs[0].changes.some(
      (change) => change.fieldName === "externalReferenceField:custom",
    ),
  );
  assert.doesNotMatch(page.html, /noDifferences/);
});

test("picker filters preview IDs and shortnames locally", () => {
  const previews = [
    { id: "uuid-first", shortname: "MIT" },
    { id: "uuid-second", shortname: "Apache" },
  ];
  const byName = renderCompare({ pickerOpen: true, search: "mit", previews });
  assert.match(byName.html, /MIT \(uuid-first\)/);
  assert.doesNotMatch(byName.html, /Apache/);
  const byId = renderCompare({ pickerOpen: true, search: "SECOND", previews });
  assert.match(byId.html, /Apache \(uuid-second\)/);
  assert.doesNotMatch(byId.html, /MIT \(uuid-first\)/);
  assert.equal(byId.queries.length, 4);
});

test("comparison picker opens a native modal and responds to closing", () => {
  const page = renderCompare({ pickerOpen: true });
  assert.ok(page.dialogProps);
  page.effects.forEach((effect) => effect());
  assert.equal(page.dialog.open, true);
  assert.equal(page.searchInput.focused, true);
  page.dialogProps.onClose();
  assert.deepEqual(page.updates[0], [0, null]);
});
