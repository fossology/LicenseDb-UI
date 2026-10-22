// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LocalIcon, type LocalIconName } from "@/components/ui/local-icon";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

type NavigationItem = {
  key: "dashboard" | "users" | "license" | "obligation" | "manageClients";
  href?: "/" | "/users";
  icon: LocalIconName;
  activeIcon: LocalIconName;
  hasSubmenu?: boolean;
};

const navigationItems: readonly NavigationItem[] = [
  {
    key: "dashboard",
    href: "/",
    icon: "dashboard_outline.svg",
    activeIcon: "dashboard_fill.svg",
  },
  {
    key: "users",
    href: "/users",
    icon: "user_outline.svg",
    activeIcon: "user_fill.svg",
  },
  {
    key: "license",
    icon: "licenses_outline.svg",
    activeIcon: "licenses_fill.svg",
    hasSubmenu: true,
  },
  {
    key: "obligation",
    icon: "obligations_outline.svg",
    activeIcon: "obligations_fill.svg",
    hasSubmenu: true,
  },
  {
    key: "manageClients",
    icon: "clients_outline.svg",
    activeIcon: "clients_fill.svg",
  },
];

export function MainNavigation() {
  const t = useTranslations("Sidebar");
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <nav aria-label={t("navigation")}>
      <SidebarMenu className="gap-1">
        {navigationItems.map(({ key, href, icon, activeIcon, hasSubmenu }) => {
          const active = href === pathname;
          const className = active
            ? "h-10 text-ldb-text-active data-active:bg-ldb-highlight data-active:text-white"
            : "h-10 text-ldb-text-secondary hover:bg-ldb-hover hover:text-white";

          return (
            <SidebarMenuItem key={key}>
              <SidebarMenuButton
                aria-disabled={!href || undefined}
                {...(href
                  ? {
                      render: (
                        <Link
                          href={href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setOpenMobile(false)}
                        />
                      ),
                    }
                  : { type: "button" })}
                isActive={active}
                tooltip={t(key)}
                className={className}
              >
                <LocalIcon
                  name={active ? activeIcon : icon}
                  size={20}
                  className="shrink-0 group-data-[collapsible=icon]:scale-150"
                />
                <span>{t(key)}</span>
                {hasSubmenu ? (
                  <LocalIcon
                    name="chevron_right_24px.svg"
                    className="ml-auto size-4 group-data-[collapsible=icon]:hidden"
                  />
                ) : null}
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
}
