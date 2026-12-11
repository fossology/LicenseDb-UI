// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { getAuthOptions, isAuthConfigured } from "@/lib/auth";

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
  const session = isAuthConfigured()
    ? await getServerSession(getAuthOptions())
    : null;
  if (!session?.user?.id) redirect(`/${locale}/login`);
  return children;
}
