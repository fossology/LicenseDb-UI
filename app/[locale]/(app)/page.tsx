// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { getServerSession } from "next-auth";
import { navigation } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { ApiError } from "@/lib/api";
import { getAuthOptions, isAuthConfigured } from "@/lib/auth";
import { DashboardAccessError, getDashboardData } from "@/lib/dashboard";
import type { DashboardData } from "@/types/dashboard";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <Suspense
      fallback={<div className="min-h-svh bg-[#f7f7f8]" aria-busy="true" />}
    >
      <AuthenticatedDashboard locale={locale} />
    </Suspense>
  );
}

async function AuthenticatedDashboard({ locale }: { locale: string }) {
  await navigation();
  await connection();
  const authOptions = getAuthOptions();
  const session = isAuthConfigured()
    ? await getServerSession({
        ...authOptions,
        callbacks: {
          ...authOptions.callbacks,
          async session(params) {
            const userSession = await authOptions.callbacks!.session!(params);
            return {
              ...userSession,
              user: { ...userSession.user, id: params.token.sub ?? "" },
              authMode: params.token.authMode,
              backendAccessToken: params.token.backendTokens?.accessToken,
            };
          },
        },
      })
    : null;

  if (!session?.user?.id) redirect(`/${locale}/login`);

  const baseUrl = process.env.LICENSEDB_API_URL;
  let dashboard: DashboardData | null = null;
  if (
    !baseUrl ||
    (!session.backendAccessToken && session.authMode !== "oauth")
  ) {
    console.error(
      "Dashboard unavailable: backend configuration or access token missing.",
    );
  } else {
    try {
      dashboard = await getDashboardData(baseUrl, session.backendAccessToken);
    } catch (error) {
      console.error(
        "Dashboard data request failed:",
        error instanceof ApiError
          ? `HTTP ${error.status}`
          : error instanceof DashboardAccessError
            ? error.message
            : "request or response error",
      );
    }
  }

  return <Dashboard data={dashboard} />;
}
