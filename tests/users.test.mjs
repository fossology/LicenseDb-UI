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
    if (specifier.startsWith("@/")) {
      return nextResolve(
        new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href,
        context,
      );
    }
    return nextResolve(specifier, context);
  },
});

const { getUsers, createUser } = await import("../lib/users.ts");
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
              stateIndex++ === 1 ? true : initial,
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
        if (name === "@/components/ui/local-icon") return { LocalIcon: "span" };
        if (name === "@/components/users-table")
          return { UsersTable: () => null };
        if (name === "@/i18n/navigation") return { useRouter: () => ({}) };
        return require(name);
      },
    });
    const markup = renderToStaticMarkup(
      exports.UsersPage({
        data: { users: [] },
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
  assert.match(html, /<td[^>]*>-<\/td>/);
  const empty = renderToStaticMarkup(
    createElement(UsersTable, { users: [], sortBy: "username" }),
  );
  assert.match(empty, /noUsers/);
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

test("users errors distinguish backend authentication and authorization", () => {
  assert.equal(getUsersLoadError(401), "unauthorized");
  assert.equal(getUsersLoadError(403), "forbidden");
  assert.equal(getUsersLoadError(503), "unavailable");
  assert.equal(getUsersLoadError(), "unavailable");
});

test("users mapping handles empty and nullable fields but rejects malformed data", () => {
  assert.deepEqual(toUsersData({ data: null }), { users: [] });
  assert.equal(
    toUsersData({ data: [{ ...user, display_name: null }] }).users[0]
      .displayName,
    null,
  );
  assert.throws(() => toUsersData({}), /Invalid users response/);
  assert.throws(
    () => toUsersData({ data: [{ ...user, id: "" }] }),
    /Invalid user/,
  );
});

test("user creation validates fields and only sends supported fields", async (context) => {
  assert.equal(parseUserCreate({ ...input, user_level: "ROOT" }), null);
  assert.equal(parseUserCreate({ ...input, user_level: "SUPER_ADMIN" }), null);
  assert.equal(parseUserCreate({ ...input, user_password: "short" }), null);
  assert.equal(parseUserCreate({ ...input, user_email: "bad" }), null);
  const parsed = parseUserCreate({
    ...input,
    user_name: " alice ",
    extra: "ignored",
  });
  assert.deepEqual(parsed, input);
  const fetchMock = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [user] }, { status: 201 }),
  );
  await createUser("https://backend.example/api/", "token", parsed);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, "https://backend.example/api/users");
  assert.equal(
    new Headers(options.headers).get("authorization"),
    "Bearer token",
  );
  assert.equal(options.method, "POST");
  assert.deepEqual(JSON.parse(options.body), input);
});
