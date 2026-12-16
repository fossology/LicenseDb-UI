// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { navigation } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { UsersPage } from "@/components/users-page";
import { ApiError } from "@/lib/api";
import { getBackendSession } from "@/lib/server-session";
import { getActiveUsersCount, getUsers } from "@/lib/users";
import { getUsersLoadError } from "@/lib/users-data";
import type { UsersPageData, UsersLoadError } from "@/types/users";

type SearchParams = { page?: string | string[]; limit?: string | string[] };

export default async function UsersRoute({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  return (
    <Suspense
      fallback={<div className="min-h-svh bg-white" aria-busy="true" />}
    >
      <AuthenticatedUsers locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function AuthenticatedUsers({
  locale,
  searchParams,
}: {
  locale: string;
  searchParams: Promise<SearchParams>;
}) {
  await navigation();
  await connection();
  const session = await getBackendSession();
  if (!session?.user?.id) redirect(`/${locale}/login`);

  const query = await searchParams;
  const rawPage = typeof query.page === "string" ? query.page : "1";
  const pageNumber = Number(rawPage);
  const page =
    /^\d+$/.test(rawPage) &&
    Number.isSafeInteger(pageNumber) &&
    pageNumber > 0 &&
    pageNumber <= Math.floor(Number.MAX_SAFE_INTEGER / 20)
      ? pageNumber
      : 1;
  const limit = query.limit === "20" ? 20 : 10;
  let data: UsersPageData | null = null;
  let loadError: UsersLoadError = "unavailable";
  if (!process.env.LICENSEDB_API_URL || !session.backendAccessToken) {
    console.error(
      "Users unavailable: backend configuration or access token missing.",
    );
  } else {
    try {
      const users = await getUsers(
        process.env.LICENSEDB_API_URL,
        session.backendAccessToken,
        page,
        limit,
      );
      const total = await getActiveUsersCount(
        process.env.LICENSEDB_API_URL,
        session.backendAccessToken,
      );
      data = { ...users, total };
    } catch (error) {
      loadError = getUsersLoadError(
        error instanceof ApiError ? error.status : undefined,
      );
      console.error(
        "Users request failed:",
        error instanceof ApiError
          ? `HTTP ${error.status}`
          : "request or response error",
      );
    }
  }
  return (
    <UsersPage
      data={data}
      loadError={loadError}
      page={page}
      limit={limit}
      backendUrl={process.env.LICENSEDB_API_URL ?? ""}
    />
  );
}
