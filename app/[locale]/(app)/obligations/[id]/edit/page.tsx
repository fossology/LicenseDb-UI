// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { Suspense } from "react";
import { ObligationForm } from "@/components/obligation-form";
import { LicenseRouteShell } from "@/components/license-route-shell";

export default function EditObligationRoute({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  return (
    <Suspense
      fallback={<main className="min-h-svh bg-background" aria-busy="true" />}
    >
      <EditObligationContent params={params} />
    </Suspense>
  );
}

async function EditObligationContent({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  return (
    <LicenseRouteShell locale={locale}>
      <ObligationForm id={id} />
    </LicenseRouteShell>
  );
}
