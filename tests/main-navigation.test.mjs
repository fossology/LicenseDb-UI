// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);

async function navigationAt(pathname, setOpenMobile = () => {}) {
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
          useSidebar: () => ({ setOpenMobile }),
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
    let mobileOpen = true;
    const navigation = await navigationAt(pathname, (open) => {
      mobileOpen = open;
    });
    assert.equal(navigation.props["aria-label"], "navigation");
    const items = navigation.props.children.props.children;
    for (const [index, href] of ["/", "/users"].entries()) {
      const link = items[index].props.children;
      assert.equal(link.props.isActive, active === href);
      assert.equal(link.props.render.props.href, href);
      assert.equal(
        link.props.render.props["aria-current"],
        active === href ? "page" : undefined,
      );
    }
    items[1].props.children.props.render.props.onClick();
    assert.equal(mobileOpen, false);
    for (const item of items.slice(2)) {
      assert.equal(item.props.children.props["aria-disabled"], true);
      assert.equal(item.props.children.props.render, undefined);
    }
  }
});
