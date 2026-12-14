// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LocalIcon, type LocalIconName } from "@/components/ui/local-icon";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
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
  const licenseList = useTranslations("LicensesPage");
  const licenseForm = useTranslations("LicenseForm");
  const licenseCompare = useTranslations("CompareLicenses");
  const licenseTransfer = useTranslations("ExportImportLicenses");
  const pathname = usePathname();
  const { state, isMobile, toggleSidebar, setOpenMobile } = useSidebar();
  const obligationActive = pathname.startsWith("/obligations");
  const licenseActive = pathname.startsWith("/licenses");
  const [obligationOpen, setObligationOpen] = useState<boolean | null>(null);
  const [licenseOpen, setLicenseOpen] = useState<boolean | null>(null);
  const isObligationOpen = obligationOpen ?? obligationActive;
  const isLicenseOpen = licenseOpen ?? licenseActive;
  const licenseItems = [
    { href: "/licenses", label: licenseList("title") },
    { href: "/licenses/new", label: licenseForm("addTitle") },
    { href: "/licenses/compare", label: licenseCompare("title") },
    { href: "/licenses/export-import", label: licenseTransfer("title") },
  ] as const;
  const obligationItems = [
    { href: "/obligations", label: t("obligationList") },
    { href: "/obligations/new", label: t("addObligation") },
    { href: "/obligations/settings", label: t("obligationSettings") },
    { href: "/obligations/compare", label: t("compareObligations") },
    { href: "/obligations/export-import", label: t("exportImportObligations") },
  ] as const;

  return (
    <nav aria-label={t("navigation")}>
      <SidebarMenu className="gap-1">
        {navigationItems.map(({ key, href, icon, activeIcon, hasSubmenu }) => {
          const isObligation = key === "obligation";
          const isLicense = key === "license";
          const isSubmenu = isObligation || isLicense;
          const isOpen = isObligation ? isObligationOpen : isLicenseOpen;
          const active = isObligation
            ? obligationActive
            : isLicense
              ? licenseActive
              : href === pathname;
          const className = active
            ? "h-10 text-ldb-text-active data-active:bg-ldb-highlight data-active:text-white"
            : "h-10 text-ldb-text-secondary hover:bg-ldb-hover hover:text-white";

          return (
            <SidebarMenuItem key={key}>
              <SidebarMenuButton
                aria-disabled={(!href && !isSubmenu) || undefined}
                aria-expanded={isSubmenu ? isOpen : undefined}
                onClick={
                  isSubmenu
                    ? () => {
                        const setOpen = isObligation
                          ? setObligationOpen
                          : setLicenseOpen;
                        if (state === "collapsed" && !isMobile) {
                          toggleSidebar();
                          setOpen(true);
                        } else {
                          setOpen(!isOpen);
                        }
                      }
                    : undefined
                }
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
                    name={
                      isSubmenu && isOpen
                        ? "chevron_down_24px.svg"
                        : "chevron_right_24px.svg"
                    }
                    className="ml-auto size-4 group-data-[collapsible=icon]:hidden"
                  />
                ) : null}
              </SidebarMenuButton>
              {isSubmenu && isOpen ? (
                <SidebarMenuSub className="border-l-0">
                  {(isObligation ? obligationItems : licenseItems).map(
                    ({ href: subHref, label }) => (
                      <SidebarMenuSubItem key={subHref}>
                        <SidebarMenuSubButton
                          isActive={pathname === subHref}
                          render={
                            <Link
                              href={subHref}
                              aria-current={
                                pathname === subHref ? "page" : undefined
                              }
                              onClick={() => setOpenMobile(false)}
                            />
                          }
                        >
                          <span>{label}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ),
                  )}
                </SidebarMenuSub>
              ) : null}
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
}
