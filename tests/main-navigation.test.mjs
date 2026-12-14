// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);

async function navigationAt(pathname) {
  const source = await readFile(
    new URL("../components/main-navigation.tsx", import.meta.url),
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
      if (name === "react") {
        return { useState: (initial) => [initial, () => {}] };
      }
      if (name === "next-intl") {
        return { useTranslations: () => (key) => key };
      }
      if (name === "@/i18n/navigation") {
        return { Link: "Link", usePathname: () => pathname };
      }
      if (name === "@/components/ui/sidebar") {
        return {
          SidebarMenu: "SidebarMenu",
          SidebarMenuItem: "SidebarMenuItem",
          SidebarMenuButton: "SidebarMenuButton",
          SidebarMenuSub: "SidebarMenuSub",
          SidebarMenuSubItem: "SidebarMenuSubItem",
          SidebarMenuSubButton: "SidebarMenuSubButton",
          useSidebar: () => ({
            state: "expanded",
            isMobile: false,
            toggleSidebar() {},
            setOpenMobile() {},
          }),
        };
      }
      if (name === "@/components/ui/local-icon") {
        return { LocalIcon: "LocalIcon" };
      }
      return require(name);
    },
  });
  return exports.MainNavigation();
}

test("navigation marks dashboard active only on its route", async () => {
  for (const [pathname, active] of [
    ["/", true],
    ["/license", false],
  ]) {
    const navigation = await navigationAt(pathname);
    assert.equal(navigation.props["aria-label"], "navigation");
    const items = navigation.props.children.props.children;
    const dashboard = items[0].props.children[0];
    assert.equal(dashboard.props.isActive, active);
    assert.equal(dashboard.props.render.props.href, "/");
    assert.equal(
      dashboard.props.render.props["aria-current"],
      active ? "page" : undefined,
    );
    for (const item of [items[4]]) {
      assert.equal(item.props.children[0].props["aria-disabled"], true);
      assert.equal(item.props.children[0].props.render, undefined);
    }
  }
});

test("navigation exposes users and the active obligation submenu", async () => {
  const navigation = await navigationAt("/obligations/new");
  const items = navigation.props.children.props.children;
  assert.equal(items[1].props.children[0].props.render.props.href, "/users");
  const [obligation, submenu] = items[3].props.children;
  assert.equal(obligation.props.isActive, true);
  assert.equal(obligation.props["aria-expanded"], true);
  const links = submenu.props.children;
  assert.equal(
    links.find((item) => item.key === "/obligations/new").props.children.props
      .isActive,
    true,
  );
});

test("license navigation opens on license routes and links to each page", async () => {
  const navigation = await navigationAt("/licenses/compare");
  const license = navigation.props.children.props.children[2].props.children;
  assert.equal(license[0].props.isActive, true);
  assert.equal(license[0].props["aria-expanded"], true);
  const links = license[1].props.children.map(
    (item) => item.props.children.props,
  );
  assert.deepEqual(
    Array.from(links, (link) => link.render.props.href),
    [
      "/licenses",
      "/licenses/new",
      "/licenses/compare",
      "/licenses/export-import",
    ],
  );
  assert.equal(links[2].render.props["aria-current"], "page");
});
