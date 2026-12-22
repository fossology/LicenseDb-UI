// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { LicenseApiProvider } from "@/components/license-api-provider";
import { getBackendSession } from "@/lib/server-session";

export default function LicensesLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-svh" aria-busy="true" />}>
      <AuthenticatedLicenses params={params}>{children}</AuthenticatedLicenses>
    </Suspense>
  );
}

async function AuthenticatedLicenses({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await connection();
  const { locale } = await params;
  const session = await getBackendSession();
  if (!session?.user?.id) redirect(`/${locale}/login`);
  return (
    <LicenseApiProvider baseUrl={process.env.LICENSEDB_API_URL ?? ""}>
      {children}
    </LicenseApiProvider>
  );
}
