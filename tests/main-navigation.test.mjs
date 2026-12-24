// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);

async function navigationAt(pathname, state = "expanded") {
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
      if (name === "react")
        return { useState: (value) => [value, () => {}], useEffect: () => {} };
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
            state,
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

test("navigation marks dashboard and users active only on their routes", async () => {
  for (const [pathname, active] of [
    ["/", "/"],
    ["/users", "/users"],
    ["/license", null],
  ]) {
    const navigation = await navigationAt(pathname);
    assert.equal(navigation.props["aria-label"], "navigation");
    const items = navigation.props.children.props.children;
    for (const [index, href] of ["/", "/users"].entries()) {
      const link = items[index].props.children[0];
      assert.equal(link.props.isActive, active === href);
      assert.equal(link.props.render.props.href, href);
      assert.equal(
        link.props.render.props["aria-current"],
        active === href ? "page" : undefined,
      );
    }
    assert.equal(items[3].props.children[0].props["aria-disabled"], undefined);
    assert.equal(items[4].props.children[0].props["aria-disabled"], true);
    assert.equal(items[4].props.children[0].props.render, undefined);
  }
});

test("obligation navigation highlights its section without disabling licenses", async () => {
  const navigation = await navigationAt("/obligations/123/edit");
  const items = navigation.props.children.props.children;
  assert.equal(items[2].props.children[0].props["aria-disabled"], undefined);
  assert.equal(items[3].props.children[0].props["aria-expanded"], true);
  assert.equal(
    items[3].props.children[2].props.children[0].props.children.props.isActive,
    true,
  );
});

test("expanded license navigation highlights only the selected page", async () => {
  for (const [pathname, selected] of [
    ["/licenses", 0],
    ["/licenses/new", 1],
    ["/licenses/compare", 2],
    ["/licenses/export-import", 3],
  ]) {
    const navigation = await navigationAt(pathname);
    const item = navigation.props.children.props.children[2];
    assert.equal(item.props.children[0].props.isActive, false);
    assert.equal(item.props.children[0].props["aria-expanded"], true);
    const subitems = item.props.children[1].props.children;
    assert.equal(subitems.length, 4);
    for (const [index, subitem] of subitems.entries()) {
      const link = subitem.props.children;
      assert.equal(link.props.isActive, index === selected);
      assert.equal(
        link.props.render.props["aria-current"],
        index === selected ? "page" : undefined,
      );
    }
  }
});

test("license detail routes select the list, and collapsed navigation indicates the section", async () => {
  const expanded = await navigationAt("/licenses/123/edit");
  const item = expanded.props.children.props.children[2];
  const list = item.props.children[1].props.children[0].props.children;
  assert.equal(item.props.children[0].props.isActive, false);
  assert.equal(list.props.isActive, true);
  assert.equal(list.props.render.props["aria-current"], undefined);

  const collapsed = await navigationAt("/licenses/new", "collapsed");
  assert.equal(
    collapsed.props.children.props.children[2].props.children[0].props.isActive,
    true,
  );
});
