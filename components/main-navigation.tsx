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
  const list = useTranslations("LicensesPage");
  const form = useTranslations("LicenseForm");
  const compare = useTranslations("CompareLicenses");
  const transfer = useTranslations("ExportImportLicenses");
  const obligationList = useTranslations("ObligationsPage");
  const obligationForm = useTranslations("ObligationForm");
  const obligationCompare = useTranslations("CompareObligations");
  const obligationTransfer = useTranslations("ExportImportObligations");
  const obligationSettings = useTranslations("ObligationSettings");
  const pathname = usePathname();
  const { state, isMobile, toggleSidebar, setOpenMobile } = useSidebar();
  const isLicenseRoute =
    pathname === "/licenses" || pathname.startsWith("/licenses/");
  const [licenseOpen, setLicenseOpen] = useState(isLicenseRoute);
  const isObligationRoute =
    pathname === "/obligations" || pathname.startsWith("/obligations/");
  const [obligationsOpen, setObligationsOpen] = useState(isObligationRoute);
  const licenseItems = [
    { href: "/licenses", label: list("title") },
    { href: "/licenses/new", label: form("addTitle") },
    { href: "/licenses/compare", label: compare("title") },
    { href: "/licenses/export-import", label: transfer("title") },
  ] as const;
  const activeLicenseHref = licenseItems.some(({ href }) => href === pathname)
    ? pathname
    : isLicenseRoute
      ? "/licenses"
      : null;
  const obligationItems = [
    { href: "/obligations", label: obligationList("title") },
    { href: "/obligations/new", label: obligationForm("addTitle") },
    { href: "/obligations/settings", label: obligationSettings("title") },
    { href: "/obligations/compare", label: obligationCompare("title") },
    {
      href: "/obligations/export-import",
      label: obligationTransfer("title"),
    },
  ] as const;
  const activeObligationHref = obligationItems.some(
    ({ href }) => href === pathname,
  )
    ? pathname
    : isObligationRoute
      ? "/obligations"
      : null;

  return (
    <nav aria-label={t("navigation")}>
      <SidebarMenu className="gap-1">
        {navigationItems.map(({ key, href, icon, activeIcon, hasSubmenu }) => {
          const isLicense = key === "license";
          const isObligation = key === "obligation";
          const hasSection = isLicense || isObligation;
          const sectionOpen = isLicense ? licenseOpen : obligationsOpen;
          const sectionActive = isLicense ? isLicenseRoute : isObligationRoute;
          const active = hasSection
            ? sectionActive && state === "collapsed" && !isMobile
            : href === pathname;
          const className = active
            ? "h-10 text-ldb-text-active data-active:bg-ldb-highlight data-active:text-white"
            : "h-10 text-ldb-text-secondary hover:bg-ldb-hover hover:text-white";

          return (
            <SidebarMenuItem key={key}>
              <SidebarMenuButton
                aria-disabled={(!href && !hasSection) || undefined}
                aria-expanded={hasSection ? sectionOpen : undefined}
                onClick={
                  hasSection
                    ? () => {
                        const setOpen = isLicense
                          ? setLicenseOpen
                          : setObligationsOpen;
                        if (state === "collapsed" && !isMobile) {
                          toggleSidebar();
                          setOpen(true);
                        } else {
                          setOpen((open) => !open);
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
                      hasSection && sectionOpen
                        ? "chevron_down_24px.svg"
                        : "chevron_right_24px.svg"
                    }
                    className="ml-auto size-4 brightness-0 invert group-data-[collapsible=icon]:hidden"
                  />
                ) : null}
              </SidebarMenuButton>
              {isLicense && licenseOpen ? (
                <SidebarMenuSub className="border-l-0">
                  {licenseItems.map(({ href: subHref, label }) => (
                    <SidebarMenuSubItem key={subHref}>
                      <SidebarMenuSubButton
                        isActive={activeLicenseHref === subHref}
                        render={
                          <Link
                            href={subHref}
                            onClick={() => setOpenMobile(false)}
                            aria-current={
                              pathname === subHref ? "page" : undefined
                            }
                          />
                        }
                      >
                        <span>{label}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              ) : null}
              {isObligation && obligationsOpen ? (
                <SidebarMenuSub className="border-l-0">
                  {obligationItems.map(({ href: subHref, label }) => (
                    <SidebarMenuSubItem key={subHref}>
                      <SidebarMenuSubButton
                        isActive={activeObligationHref === subHref}
                        render={
                          <Link
                            href={subHref}
                            onClick={() => setOpenMobile(false)}
                            aria-current={
                              pathname === subHref ? "page" : undefined
                            }
                          />
                        }
                      >
                        <span>{label}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              ) : null}
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
}
