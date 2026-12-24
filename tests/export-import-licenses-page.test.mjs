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

const require = createRequire(import.meta.url);
const source = await readFile(
  new URL("../components/export-import-licenses-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
  },
});

function renderPage() {
  let stateIndex = 0;
  const states = [];
  const buttons = [];
  const radios = [];
  const imports = [];
  let input;
  let markup;
  const exports = {};
  const jsxRuntime = require("react/jsx-runtime");
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "react")
        return {
          useState: (initial) => {
            const index = stateIndex++;
            if (!(index in states)) states[index] = initial;
            return [
              states[index],
              (value) => {
                states[index] = value;
              },
            ];
          },
          useRef: () => ({ current: null }),
          useEffect: () => {},
        };
      if (name === "react/jsx-runtime")
        return {
          ...jsxRuntime,
          jsx: (type, props, key) => {
            if (type === "input" && props.type === "file") input = props;
            if (type === "input" && props.type === "radio") radios.push(props);
            return jsxRuntime.jsx(type, props, key);
          },
        };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQueryClient: () => ({ invalidateQueries: async () => {} }),
        };
      if (name === "@/components/ui/button")
        return {
          Button: (props) => {
            buttons.push(props);
            return createElement("button", null, props.children);
          },
        };
      if (name === "@/components/ui/two-column-layout")
        return {
          TwoColumnLayout: ({ first, second }) =>
            createElement(Fragment, null, first, second),
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/ui/transfer-format-selector")
        return {
          TransferFormatSelector: ({ name, value, onChange }) =>
            createElement(
              "div",
              null,
              ...["json", "csv"].map((format) => {
                const props = {
                  type: "radio",
                  name,
                  checked: value === format,
                  onChange: () => onChange(format),
                };
                radios.push(props);
                return createElement("input", { ...props, key: format });
              }),
            ),
        };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "https://backend.example" };
      if (name === "@/lib/licenses-client")
        return {
          importLicenses: async (_baseUrl, licenses, allowOverwrite) => {
            imports.push({ licenses, allowOverwrite });
            return licenses.map(() => ({ status: 201 }));
          },
        };
      if (name === "@/lib/license-transfer")
        return { validateLicenses: (licenses) => licenses };
      return require(name);
    },
  });
  function render() {
    stateIndex = 0;
    buttons.length = 0;
    radios.length = 0;
    markup = renderToStaticMarkup(
      createElement(exports.ExportImportLicensesPage),
    );
  }
  async function selectFile(licenses) {
    await input.onChange({
      target: {
        files: [{ text: async () => JSON.stringify(licenses) }],
        value: "selected",
      },
    });
  }
  render();
  return {
    render,
    selectFile,
    imports,
    buttons,
    radios,
    get markup() {
      return markup;
    },
  };
}

test("import and export format selections remain independent", () => {
  const page = renderPage();
  page.radios.filter((radio) => radio.name === "export-format")[1].onChange();
  page.render();
  const exportRadios = page.radios.filter(
    (radio) => radio.name === "export-format",
  );
  const importRadios = page.radios.filter(
    (radio) => radio.name === "import-format",
  );
  assert.equal(exportRadios[1].checked, true);
  assert.equal(importRadios[0].checked, true);
});

test("imports with IDs require confirmation and can be cancelled", async () => {
  const page = renderPage();
  assert.doesNotMatch(page.markup, /type="checkbox"/);
  const licenses = [{ id: "123" }];
  await page.selectFile(licenses);
  page.render();
  assert.deepEqual(page.imports, []);
  assert.match(page.markup, /confirmImportDescription/);
  page.buttons.find((button) => button.children === "cancelImport").onClick();
  page.render();
  assert.deepEqual(page.imports, []);

  await page.selectFile(licenses);
  page.render();
  page.buttons.find((button) => button.children === "confirmImport").onClick();
  assert.equal(page.imports.length, 1);
  assert.equal(page.imports[0].licenses[0].id, "123");
  assert.equal(page.imports[0].allowOverwrite, true);
});

test("imports without IDs proceed without overwrite permission", async () => {
  const page = renderPage();
  await page.selectFile([{ shortname: "new" }]);
  assert.equal(page.imports.length, 1);
  assert.equal(page.imports[0].allowOverwrite, false);
  page.render();
  assert.doesNotMatch(page.markup, /confirmImportDescription<\/p>/);
});
