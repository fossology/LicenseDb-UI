// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type { ReactNode } from "react";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { getAuthConfiguration } from "@/lib/auth-configuration";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={<main className="min-h-svh bg-[#100712]" aria-busy="true" />}
    >
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}

async function AppShell({ children }: { children: ReactNode }) {
  await connection();
  const { configured, mode, providerName } = getAuthConfiguration();

  return (
    <AppSidebar
      authConfigured={configured}
      authMode={mode}
      providerName={providerName}
    >
      {children}
    </AppSidebar>
  );
}
