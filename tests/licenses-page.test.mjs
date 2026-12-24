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
const source = await readFile(
  new URL("../components/licenses-page.tsx", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
  },
});

function renderPage(query) {
  let stateIndex = 0;
  const states = [];
  const updates = [];
  let footer;
  let table;
  let mutation;
  let markup;
  let searchInput;
  let queryOptions;
  let debouncedSearch;
  const buttons = [];
  const submitted = [];
  const invalidated = [];
  const deactivated = [];
  let cached = query.data;
  const queryClient = {
    cancelQueries: async () => {},
    getQueryData: () => cached,
    setQueryData: (_key, value) => (cached = value),
    invalidateQueries: async ({ queryKey }) =>
      invalidated.push(Array.from(queryKey)),
  };
  const exports = {};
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
                updates[index] = value;
                states[index] =
                  typeof value === "function" ? value(states[index]) : value;
              },
            ];
          },
          useRef: () => ({ current: null }),
          useEffect: () => {},
        };
      if (name === "react/jsx-runtime") {
        const runtime = require(name);
        return {
          ...runtime,
          jsx: (type, props, key) => {
            if (type === "input" && props.type === "search")
              searchInput = props;
            return runtime.jsx(type, props, key);
          },
        };
      }
      if (name === "@/hooks/use-debounced-value")
        return { useDebouncedValue: (value) => debouncedSearch ?? value };
      if (name === "next-intl")
        return {
          useTranslations: () => (key, values) =>
            values ? `${key}:${Object.values(values).join(",")}` : key,
        };
      if (name === "@tanstack/react-query")
        return {
          useQuery: (options) => {
            queryOptions = options;
            return query;
          },
          useQueryClient: () => queryClient,
          useMutation: (options) => {
            mutation = options;
            return {
              reset: () => {},
              mutate: (variables) => submitted.push(variables),
              isPending: false,
              isError: false,
            };
          },
        };
      if (name === "@/components/ui/button")
        return {
          Button: (props) => {
            buttons.push(props);
            return createElement("button", null, props.children);
          },
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/licenses-table")
        return {
          LicensesTable: (props) => {
            table = props;
            return null;
          },
        };
      if (name === "@/components/ui/table-footer")
        return {
          TableFooter: (props) => {
            footer = props;
            return null;
          },
        };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "https://backend.example" };
      if (name === "@/lib/licenses-client")
        return { deactivateLicense: async (...args) => deactivated.push(args) };
      if (name === "@/i18n/navigation")
        return { Link: ({ children }) => createElement("a", null, children) };
      return require(name);
    },
  });
  function render() {
    stateIndex = 0;
    buttons.length = 0;
    footer = undefined;
    markup = renderToStaticMarkup(createElement(exports.LicensesPage));
  }
  render();
  return {
    get footer() {
      return footer;
    },
    get table() {
      return table;
    },
    updates,
    get mutation() {
      return mutation;
    },
    invalidated,
    deactivated,
    get markup() {
      return markup;
    },
    buttons,
    submitted,
    render,
    cached: () => cached,
    get searchInput() {
      return searchInput;
    },
    get queryOptions() {
      return queryOptions;
    },
    setDebouncedSearch(value) {
      debouncedSearch = value;
    },
  };
}

test("search waits for the debounced value without showing stale results", () => {
  const page = renderPage({
    data: {
      data: [{ id: "1" }],
      pagination: { resourceCount: 1 },
    },
  });
  page.setDebouncedSearch("");
  page.searchInput.onChange({ target: { value: "MIT" } });
  page.render();
  assert.equal(page.queryOptions.enabled, false);
  assert.equal(page.table.licenses.length, 0);
  assert.equal(page.table.emptyMessage, "loading");
  assert.equal(page.footer, undefined);
  page.setDebouncedSearch("MIT");
  page.render();
  assert.equal(page.queryOptions.enabled, true);
  assert.equal(page.queryOptions.queryKey[1].search, "MIT");
});

test("license pagination uses the shared footer and resets page size", () => {
  const { footer, updates } = renderPage({
    data: {
      data: [{ id: "1" }],
      pagination: { resourceCount: 31 },
    },
  });
  assert.equal(footer.page, 1);
  assert.equal(footer.pageSize, 10);
  assert.equal(footer.rowCount, 1);
  assert.equal(footer.total, 31);
  assert.equal(footer.labels.showing, "showing:1,1,31");
  assert.deepEqual(Array.from(footer.pageSizeOptions), [10, 20]);
  footer.onPageChange(2);
  assert.equal(updates[0], 2);
  footer.onPageSizeChange(20);
  assert.equal(updates[1], 20);
  assert.equal(updates[0], 1);
});

test("license pagination does not show invented totals on failure", () => {
  const { footer } = renderPage({ isError: true });
  assert.equal(footer, undefined);
});

test("deactivation requires confirmation and updates the list only after success", async () => {
  const selected = { id: "1", shortName: "MIT" };
  const initial = {
    data: [selected],
    pagination: { resourceCount: 1, totalPages: 1, page: 1, limit: 15 },
  };
  const page = renderPage({ data: initial });
  assert.doesNotMatch(page.markup, /sortBy|filters/);
  page.table.onDelete(selected);
  assert.equal(page.updates[3], selected);
  assert.deepEqual(page.deactivated, []);
  assert.deepEqual(page.submitted, []);
  page.render();
  page.buttons.find((button) => button.children === "delete").onClick();
  const variables = {
    id: "1",
    query: { page: 1, limit: 15, search: "", sortOrder: "asc" },
  };
  assert.equal(page.submitted.length, 1);
  assert.equal(page.submitted[0].id, variables.id);
  assert.equal(page.submitted[0].query.page, variables.query.page);
  await page.mutation.mutationFn(variables);
  assert.deepEqual(page.deactivated, [["https://backend.example", "1"]]);
  assert.equal(page.cached(), initial);
  page.mutation.onSuccess(undefined, variables);
  assert.equal(page.cached().data.length, 0);
  assert.equal(page.cached().pagination.resourceCount, 0);
  await page.mutation.onSettled(undefined, null, variables);
  assert.deepEqual(page.invalidated, [["licenses"], ["license", "1"]]);
});

test("an unconfirmed deactivation leaves cached data intact and refreshes it", async () => {
  const initial = {
    data: [{ id: "1" }],
    pagination: { resourceCount: 1, totalPages: 1, page: 1, limit: 15 },
  };
  const page = renderPage({ data: initial });
  await page.mutation.onSettled(undefined, new Error("failed"), {
    id: "1",
    query: { page: 1, limit: 15, search: "", sortOrder: "asc" },
  });
  assert.equal(page.cached(), initial);
  assert.deepEqual(page.invalidated, [["licenses"], ["license", "1"]]);
});

test("deleting the only record on a later page returns to the previous page", () => {
  const page = renderPage({
    data: {
      data: [{ id: "last" }],
      pagination: { resourceCount: 16, totalPages: 2, page: 2, limit: 15 },
    },
  });
  page.mutation.onSuccess(undefined, {
    id: "last",
    query: { page: 2, limit: 15, search: "", sortOrder: "asc" },
  });
  assert.equal(page.cached().pagination.totalPages, 1);
  assert.equal(page.updates[0](2), 1);
  assert.equal(page.updates[0](3), 3);
});

test("the license table uses the shared table and passes the selected row to delete", async () => {
  const tableSource = await readFile(
    new URL("../components/licenses-table.tsx", import.meta.url),
    "utf8",
  );
  const { outputText: tableOutput } = ts.transpileModule(tableSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  const DataTable = () => null;
  runInNewContext(tableOutput, {
    exports,
    require(name) {
      if (name === "react") return { useMemo: (factory) => factory() };
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@/components/ui/button") return { Button: () => null };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/ui/data-table")
        return { DataTable, features: {} };
      if (name === "@/i18n/navigation") return { Link: () => null };
      return require(name);
    },
  });
  const license = { id: "1" };
  let selected;
  const props = {
    licenses: [license],
    emptyMessage: "empty",
    onDelete: (value) => (selected = value),
    deleting: false,
  };
  const table = exports.LicensesTable(props);
  assert.equal(table.type, DataTable);
  for (const [field, value] of [
    ["spdxId", "LicenseRef-EXAMPLE-LONG-ID"],
    ["shortName", "EXAMPLE-LONG-NAME"],
  ]) {
    const column = table.props.columns.find(
      (item) => item.accessorKey === field,
    );
    const cell = column.cell({ row: { original: { [field]: value } } });
    assert.match(cell.props.className, /\btruncate\b/);
    assert.equal(cell.props.title, value);
  }
  const risk = table.props.columns.find(
    (column) => column.accessorKey === "risk",
  );
  assert.match(
    risk.cell({ row: { original: { risk: 4 } } }).props.className,
    /whitespace-nowrap.*bg-license-risk-orange text-ldb-dark/,
  );
  assert.match(
    risk.cell({ row: { original: { risk: 2 } } }).props.className,
    /bg-license-risk-green text-white/,
  );
  const actions = table.props.columns.find((column) => column.id === "actions");
  const deleteButton = actions.cell({ row: { original: license } }).props
    .children[1];
  assert.equal(deleteButton.props.disabled, false);
  deleteButton.props.onClick();
  assert.equal(selected, license);
  const disabledTable = exports.LicensesTable({ ...props, deleting: true });
  const disabledActions = disabledTable.props.columns.find(
    (column) => column.id === "actions",
  );
  assert.equal(
    disabledActions.cell({ row: { original: license } }).props.children[1].props
      .disabled,
    true,
  );
});
