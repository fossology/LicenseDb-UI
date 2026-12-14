// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import type { ReactNode } from "react";
import { LocalIcon } from "@/components/ui/local-icon";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppControls } from "@/components/app-controls";
import { MainNavigation } from "@/components/main-navigation";
import type { AuthMode } from "@/lib/auth-configuration";

function CollapseControl({
  expandLabel,
  collapseLabel,
}: {
  expandLabel: string;
  collapseLabel: string;
}) {
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const label = collapsed ? expandLabel : collapseLabel;

  return (
    <SidebarMenuButton
      type="button"
      tooltip={label}
      onClick={toggleSidebar}
      className="h-9 text-ldb-text-secondary hover:bg-ldb-hover hover:text-white group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2!"
    >
      <LocalIcon
        name={collapsed ? "sidebar_open.svg" : "sidebar_close.svg"}
        size={24}
        className="shrink-0"
      />
      <span>{label}</span>
    </SidebarMenuButton>
  );
}

export function AppSidebar({
  authConfigured,
  authMode,
  providerName,
  children,
}: {
  authConfigured: boolean;
  authMode: AuthMode | null;
  providerName: string;
  children: ReactNode;
}) {
  const t = useTranslations("Sidebar");
  const { data: session } = useSession();
  const profileName = session?.user?.name;

  return (
    <TooltipProvider delay={0}>
      <SidebarProvider className="licensedb-sidebar min-h-svh">
        <Sidebar collapsible="icon" className="border-ldb-border">
          <SidebarHeader className="gap-4 px-4 pt-6 pb-4">
            <div className="flex h-10 items-center gap-2.5 overflow-hidden px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
              <Image
                src="/ldb.ico"
                alt=""
                aria-hidden="true"
                width={20}
                height={20}
                unoptimized
                className="size-8 shrink-0"
              />
              <span className="truncate text-2xl leading-none font-semibold text-white group-data-[collapsible=icon]:hidden">
                LicenseDb
              </span>
            </div>
            <SidebarSeparator className="mx-0 w-full bg-ldb-border" />
          </SidebarHeader>

          <SidebarContent className="px-3">
            <MainNavigation />
          </SidebarContent>

          <SidebarFooter className="gap-3 px-4 pb-4">
            <SidebarMenu>
              <SidebarMenuItem>
                <CollapseControl
                  expandLabel={t("expandSidebar")}
                  collapseLabel={t("collapseSidebar")}
                />
              </SidebarMenuItem>
            </SidebarMenu>
            {session?.user?.id ? (
              <details className="group/profile relative">
                <summary
                  className="flex min-h-18 w-full min-w-0 cursor-pointer list-none items-center gap-3 rounded-md bg-ldb-profile px-3 py-2.5 text-left text-white transition-colors hover:bg-ldb-profile-hover group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:min-h-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! [&::-webkit-details-marker]:hidden"
                  aria-label={t("profileLabel", {
                    name: profileName ?? t("user"),
                  })}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ldb-avatar text-xl font-medium text-white">
                    {(profileName ?? t("user")).charAt(0).toUpperCase()}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-base font-medium">
                      {profileName ?? t("user")}
                    </span>
                    <span className="mt-0.5 text-sm text-ldb-text-muted">
                      {t("user")}
                    </span>
                  </span>
                  <LocalIcon
                    name="chevron_down_24px.svg"
                    className="size-4 shrink-0 transition-transform group-open/profile:rotate-180 group-data-[collapsible=icon]:hidden"
                  />
                </summary>
                <div className="absolute bottom-full left-0 z-50 mb-2 max-h-(--sidebar-profile-menu-max-height) w-(--sidebar-profile-menu-width) overflow-y-auto rounded-md border border-ldb-border bg-ldb-popover p-3 shadow-xl group-data-[collapsible=icon]:hidden">
                  <AppControls
                    authConfigured={authConfigured}
                    authMode={authMode}
                    providerName={providerName}
                    variant="sidebar"
                  />
                </div>
              </details>
            ) : (
              <div className="group-data-[collapsible=icon]:hidden">
                <AppControls
                  authConfigured={authConfigured}
                  authMode={authMode}
                  providerName={providerName}
                  variant="sidebar"
                />
              </div>
            )}
            <SidebarSeparator className="mx-0 w-full bg-ldb-border" />
            <div className="truncate px-2 text-center text-sm text-ldb-text-subtle group-data-[collapsible=icon]:px-0">
              2.0.0
              <span className="group-data-[collapsible=icon]:hidden">
                &nbsp;© 2026&nbsp; LicenseDb
              </span>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="relative min-h-svh min-w-0 flex-1 bg-white">
          <SidebarTrigger
            aria-label={t("openSidebar")}
            title={t("openSidebar")}
            className="fixed top-4 left-4 z-20 md:hidden"
          />
          {children}
        </main>
      </SidebarProvider>
    </TooltipProvider>
  );
}
