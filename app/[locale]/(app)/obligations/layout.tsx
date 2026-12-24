// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ObligationApiProvider } from "@/components/obligation-api-provider";
import { getBackendSession } from "@/lib/server-session";

export default function ObligationsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-svh" aria-busy="true" />}>
      <AuthenticatedObligations params={params}>
        {children}
      </AuthenticatedObligations>
    </Suspense>
  );
}

async function AuthenticatedObligations({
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
    <ObligationApiProvider baseUrl={process.env.LICENSEDB_API_URL ?? ""}>
      {children}
    </ObligationApiProvider>
  );
}
