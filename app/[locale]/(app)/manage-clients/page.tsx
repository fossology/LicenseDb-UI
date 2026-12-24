// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { navigation } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ManageClientsPage } from "@/components/manage-clients-page";
import { ApiError } from "@/lib/api";
import { getClients } from "@/lib/clients";
import { getBackendSession } from "@/lib/server-session";
import type { Client } from "@/types/clients";

export default async function ManageClientsRoute({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <Suspense
      fallback={<div className="min-h-svh bg-white" aria-busy="true" />}
    >
      <ClientsContent locale={locale} />
    </Suspense>
  );
}

async function ClientsContent({ locale }: { locale: string }) {
  await navigation();
  await connection();
  const session = await getBackendSession();
  if (!session?.user?.id) redirect(`/${locale}/login`);

  const backendUrl = process.env.LICENSEDB_API_URL ?? "";
  let clients: Client[] | null = null;
  if (backendUrl && session.backendAccessToken) {
    try {
      clients = await getClients(backendUrl, session.backendAccessToken);
    } catch (error) {
      console.error(
        "Clients request failed:",
        error instanceof ApiError
          ? `HTTP ${error.status}`
          : "request or response error",
      );
    }
  } else {
    console.error(
      "Clients unavailable: backend configuration or access token missing.",
    );
  }
  return <ManageClientsPage clients={clients} backendUrl={backendUrl} />;
}
