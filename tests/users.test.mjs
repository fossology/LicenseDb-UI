// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire, registerHooks } from "node:module";
import { test } from "node:test";
import { runInNewContext, runInThisContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import {
  getUsersLoadError,
  parseUserCreate,
  toUsersData,
} from "../lib/users-data.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    }
    if (specifier === "next-auth/react") {
      return {
        url: "data:text/javascript,export const getSession = async () => globalThis.usersTestSession",
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    }
    return nextResolve(specifier, context);
  },
});

const { getUsers, getActiveUsersCount } = await import("../lib/users.ts");
const { createUser } = await import("../lib/users-client.ts");
const require = createRequire(import.meta.url);
const user = {
  id: "1",
  user_name: "alice",
  display_name: "Alice",
  user_email: "alice@example.com",
  user_level: "ADMIN",
};
const input = {
  user_name: "alice",
  display_name: "Alice",
  user_email: "alice@example.com",
  user_level: "USER",
  user_password: "password",
};

test("add-user dialog displays localized field prompts", async () => {
  const source = await readFile(
    new URL("../components/users-page.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  for (const locale of ["en", "de"]) {
    const messages = JSON.parse(
      await readFile(new URL(`../messages/${locale}.json`, import.meta.url)),
    ).UsersPage;
    let stateIndex = 0;
    const exports = {};
    runInNewContext(outputText, {
      exports,
      require(name) {
        if (name === "react") {
          return {
            useState: (initial) => [
              stateIndex++ === 0 ? true : initial,
              () => {},
            ],
            useEffect: () => {},
            useRef: () => ({ current: null }),
          };
        }
        if (name === "next-intl") {
          return {
            useTranslations: () => (key) => {
              assert.equal(
                typeof messages[key],
                "string",
                `missing ${locale}.${key}`,
              );
              return messages[key];
            },
          };
        }
        if (name === "@/components/ui/button") return { Button: "button" };
        if (name === "@/lib/users-client")
          return { createUser: async () => {} };
        if (name === "@/lib/users-data") return { parseUserCreate };
        if (name === "@/components/ui/local-icon") return { LocalIcon: "span" };
        if (name === "@/components/users-table")
          return { UsersTable: () => null };
        if (name === "@/components/ui/table-footer")
          return { TableFooter: () => null };
        if (name === "@/i18n/navigation") return { useRouter: () => ({}) };
        return require(name);
      },
    });
    const markup = renderToStaticMarkup(
      exports.UsersPage({
        data: { users: [], total: 0 },
        loadError: "unavailable",
        page: 1,
        limit: 10,
      }),
    );
    for (const key of [
      "usernamePlaceholder",
      "displayNamePlaceholder",
      "emailPlaceholder",
      "passwordPlaceholder",
    ]) {
      assert.ok(markup.includes(`placeholder="${messages[key]}"`));
    }
    assert.match(markup, /<dialog/);
  }
});

test("user creation reads typed form controls and submits their values", async () => {
  const source = await readFile(
    new URL("../components/users-page.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const refs = [
    { current: null },
    ...["alice", "Alice", "alice@example.com", "password", "USER"].map(
      (value) => ({ current: { value } }),
    ),
  ];
  let stateIndex = 0;
  let refIndex = 0;
  let submitted;
  let refreshed = false;
  const exports = {};
  const load = runInThisContext(
    `(function(exports, require) { ${outputText}\n})`,
  );
  load(exports, (name) => {
    if (name === "react")
      return {
        useState: (initial) => [stateIndex++ === 0 ? true : initial, () => {}],
        useEffect: () => {},
        useRef: () => refs[refIndex++],
      };
    if (name === "next-intl") return { useTranslations: () => (key) => key };
    if (name === "@/components/ui/button") return { Button: "button" };
    if (name === "@/components/ui/local-icon") return { LocalIcon: "span" };
    if (name === "@/components/users-table") return { UsersTable: () => null };
    if (name === "@/components/ui/table-footer")
      return { TableFooter: () => null };
    if (name === "@/lib/users-data") return { parseUserCreate };
    if (name === "@/lib/users-client")
      return {
        createUser: async (url, values) => {
          submitted = { url, values };
        },
      };
    if (name === "@/i18n/navigation")
      return { useRouter: () => ({ refresh: () => (refreshed = true) }) };
    return require(name);
  });
  const findElement = (node, predicate) => {
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = findElement(child, predicate);
        if (found) return found;
      }
      return null;
    }
    if (!node?.props) return null;
    if (predicate(node)) return node;
    return findElement(node.props.children, predicate);
  };
  const tree = exports.UsersPage({
    data: { users: [], total: 0 },
    loadError: "unavailable",
    page: 1,
    limit: 10,
    backendUrl: "https://backend.example/api",
  });
  for (const [index, name] of [
    "username",
    "displayName",
    "email",
    "password",
    "accessLevel",
  ].entries()) {
    assert.equal(
      findElement(tree, (node) => node.props.name === name).props.ref,
      refs[index + 1],
    );
  }
  const form = findElement(tree, (node) => node.type === "form");
  await form.props.onSubmit({ preventDefault() {} });
  assert.deepEqual(submitted, {
    url: "https://backend.example/api",
    values: input,
  });
  assert.equal(refreshed, true);
});

test("users table sorts the current page and renders null and empty values", async () => {
  const loadComponent = async (path, dependencies) => {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    const exports = {};
    const load = runInThisContext(
      `(function(exports, require) { ${outputText}\n})`,
    );
    load(exports, (name) => {
      if (name in dependencies) return dependencies[name];
      return require(name);
    });
    return exports;
  };
  const dataTable = await loadComponent("../components/ui/data-table.tsx", {});
  const { UsersTable } = await loadComponent("../components/users-table.tsx", {
    "@/components/ui/data-table": dataTable,
    "next-intl": { useTranslations: () => (key) => key },
  });
  const users = [
    {
      id: "1",
      username: "zulu",
      displayName: null,
      email: null,
      accessLevel: "SUPER_ADMIN",
    },
    {
      id: "2",
      username: "alpha",
      displayName: "Alice",
      email: "alice@example.test",
      accessLevel: "ADMIN",
    },
  ];
  const html = renderToStaticMarkup(
    createElement(UsersTable, { users, sortBy: "username" }),
  );
  assert.ok(html.indexOf("alpha") < html.indexOf("zulu"));
  assert.match(html, /SUPER_ADMIN/);
  assert.match(html, /<td[^>]*class="[^"]*break-all/);
  assert.match(html, /<td[^>]*>-<\/td>/);
  const empty = renderToStaticMarkup(
    createElement(UsersTable, { users: [], sortBy: "username" }),
  );
  assert.match(empty, /noUsers/);
});

test("table footer navigates and disables next at the end of the total", async () => {
  const source = await readFile(
    new URL("../components/ui/table-footer.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "@/components/ui/button") return { Button: "button" };
      if (name === "@/components/ui/local-icon") return { LocalIcon: "span" };
      return require(name);
    },
  });
  let selectedPage;
  const props = {
    page: 1,
    pageSize: 10,
    rowCount: 10,
    total: 20,
    onPageChange: (page) => {
      selectedPage = page;
    },
    onPageSizeChange: () => {},
    pageSizeOptions: [10, 20],
    labels: {
      showing: "Showing 1 to 10 of 20 entries",
      previous: "Previous",
      previousPage: "Previous page",
      next: "Next",
      nextPage: "Next page",
      currentPage: "Page 1",
      rowsPerPage: "Rows per page",
    },
  };
  const footer = exports.TableFooter(props);
  const [, controls, selector] = footer.props.children;
  assert.equal(controls.props.children[0].props.disabled, true);
  assert.equal(controls.props.children[2].props.disabled, false);
  controls.props.children[2].props.onClick();
  assert.equal(selectedPage, 2);
  assert.equal(selector.props.value, 10);
  const last = exports.TableFooter({ ...props, page: 2 });
  assert.equal(last.props.children[1].props.children[2].props.disabled, true);
  const empty = exports.TableFooter({ ...props, total: 0, rowCount: 0 });
  assert.equal(empty.props.children[1].props.children[2].props.disabled, true);
});

test("users loader forwards token and paginated request without caching", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: [user],
      paginationmeta: { resource_count: 21, total_pages: 3 },
    }),
  );
  const result = await getUsers(
    "https://backend.example/api/",
    "secret",
    2,
    10,
  );
  assert.deepEqual(result, {
    users: [
      {
        id: "1",
        username: "alice",
        displayName: "Alice",
        email: "alice@example.com",
        accessLevel: "ADMIN",
      },
    ],
  });
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(
    url,
    "https://backend.example/api/users?active=true&page=2&limit=10",
  );
  assert.equal(
    new Headers(options.headers).get("authorization"),
    "Bearer secret",
  );
  assert.equal(options.cache, "no-store");
});

test("users loader rejects missing tokens and propagates backend failures", async (context) => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({}, { status: 403 }),
  );
  await assert.rejects(
    getUsers("https://backend.example", "", 1, 10),
    /token missing/,
  );
  assert.equal(fetchMock.mock.callCount(), 0);
  await assert.rejects(getUsers("https://backend.example", "token", 1, 10), {
    status: 403,
  });
});

test("active user total comes from the authenticated dashboard response", async (context) => {
  let payload = { data: { users_count: 21 } };
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json(payload),
  );
  assert.equal(
    await getActiveUsersCount("https://backend.example/api/", "token"),
    21,
  );
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, "https://backend.example/api/dashboard");
  assert.equal(
    new Headers(options.headers).get("authorization"),
    "Bearer token",
  );
  assert.equal(options.cache, "no-store");
  for (const invalid of [-1, 1.5, null, "21"]) {
    payload = { data: { users_count: invalid } };
    await assert.rejects(
      getActiveUsersCount("https://backend.example/api", "token"),
      /Invalid active user count/,
    );
  }
});

test("users errors distinguish backend authentication and authorization", () => {
  assert.equal(getUsersLoadError(401), "unauthorized");
  assert.equal(getUsersLoadError(403), "forbidden");
  assert.equal(getUsersLoadError(503), "unavailable");
  assert.equal(getUsersLoadError(), "unavailable");
});

test("users mapping handles empty and nullable fields", () => {
  assert.deepEqual(toUsersData({ data: null }), { users: [] });
  assert.equal(
    toUsersData({ data: [{ ...user, display_name: null }] }).users[0]
      .displayName,
    null,
  );
});

test("user creation validates fields and only sends supported fields", async (context) => {
  const form = (overrides = {}) => {
    return {
      username: "alice",
      displayName: "Alice",
      email: "alice@example.com",
      accessLevel: "USER",
      password: "password",
      ...overrides,
    };
  };
  assert.equal(parseUserCreate(form({ username: " " })), null);
  assert.equal(parseUserCreate(form({ displayName: " " })), null);
  assert.equal(parseUserCreate(form({ accessLevel: "ROOT" })), null);
  assert.equal(parseUserCreate(form({ accessLevel: "SUPER_ADMIN" })), null);
  assert.equal(parseUserCreate(form({ password: "short" })), null);
  assert.equal(parseUserCreate(form({ email: "bad" })), null);
  const parsed = parseUserCreate(
    form({ username: " alice ", extra: "ignored" }),
  );
  assert.deepEqual(parsed, input);
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [user] }, { status: 201 }),
  );
  globalThis.usersTestSession = {
    user: { id: "alice" },
    backendAccessToken: "token",
  };
  await createUser("https://backend.example/api/", parsed);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, "https://backend.example/api/users");
  assert.equal(
    new Headers(options.headers).get("authorization"),
    "Bearer token",
  );
  assert.equal(options.method, "POST");
  assert.equal(options.redirect, "error");
  assert.equal(options.cache, "no-store");
  assert.deepEqual(JSON.parse(options.body), input);
  globalThis.usersTestSession = null;
  await assert.rejects(createUser("https://backend.example/api/", parsed));
  assert.equal(fetchMock.mock.callCount(), 1);
  globalThis.usersTestSession = { user: { id: "alice" } };
  await assert.rejects(createUser("https://backend.example/api/", parsed));
  assert.equal(fetchMock.mock.callCount(), 1);
  globalThis.usersTestSession = null;
});

test("user creation propagates backend authorization failures", async (context) => {
  globalThis.usersTestSession = {
    user: { id: "alice" },
    backendAccessToken: "token",
  };
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({}, { status: 403 }),
  );
  try {
    await assert.rejects(createUser("https://backend.example/api", input), {
      status: 403,
    });
  } finally {
    globalThis.usersTestSession = null;
  }
});
