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
    const dashboard = items[0].props.children;
    assert.equal(dashboard.props.isActive, active);
    assert.equal(dashboard.props.render.props.href, "/");
    assert.equal(
      dashboard.props.render.props["aria-current"],
      active ? "page" : undefined,
    );
    for (const item of items.slice(1)) {
      assert.equal(item.props.children.props["aria-disabled"], true);
      assert.equal(item.props.children.props.render, undefined);
    }
  }
});
