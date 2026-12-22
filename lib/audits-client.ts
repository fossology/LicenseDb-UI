"use client";

import { getSession } from "next-auth/react";
import { fetchJson } from "@/lib/api";
import { AUDIT_PAGE_SIZE, toRecentChanges } from "@/lib/dashboard-data";
import type { BackendAudit } from "@/types/dashboard";

export async function getAuditPage(
  baseUrl: string,
  page: number,
  signal: AbortSignal,
) {
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new Error("Invalid audit page.");
  }
  const session = await getSession();
  if (!baseUrl || !session?.user?.id || !session.backendAccessToken?.trim()) {
    throw new Error("Request requires an authenticated session.");
  }
  signal.throwIfAborted();
  const response = await fetchJson<{ data?: BackendAudit[] | null }>(
    `${baseUrl.replace(/\/+$/, "")}/audits?limit=${AUDIT_PAGE_SIZE}&page=${page}`,
    {
      headers: { Authorization: `Bearer ${session.backendAccessToken}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    },
  );
  if (!Array.isArray(response.data)) throw new Error("Invalid audits response");
  return toRecentChanges(response.data);
}
