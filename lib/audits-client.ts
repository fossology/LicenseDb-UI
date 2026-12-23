// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { getSession } from "next-auth/react";
import { ApiError, fetchJson } from "@/lib/api";
import { AUDIT_PAGE_SIZE, toRecentChanges } from "@/lib/dashboard-data";
import type { BackendAudit } from "@/types/dashboard";

export type AuditChange = {
  fieldName: string;
  fieldValueOld: string | null;
  fieldValueNew: string | null;
};

export async function getAuditChanges(
  baseUrl: string,
  auditId: string,
  signal: AbortSignal,
): Promise<AuditChange[]> {
  const session = await getSession();
  if (
    !baseUrl ||
    !auditId ||
    !session?.user?.id ||
    !session.backendAccessToken?.trim()
  ) {
    throw new Error("Request requires an authenticated session and audit ID.");
  }
  signal.throwIfAborted();
  let response: {
    data?: Array<{
      field: string;
      old_value: string | null;
      updated_value: string | null;
    }> | null;
  };
  try {
    response = await fetchJson(
      `${baseUrl.replace(/\/+$/, "")}/audits/${encodeURIComponent(auditId)}/changes`,
      {
        headers: { Authorization: `Bearer ${session.backendAccessToken}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
  if (!Array.isArray(response.data))
    throw new Error("Invalid changelog response");
  return response.data.map((change) => ({
    fieldName: change.field,
    fieldValueOld: change.old_value,
    fieldValueNew: change.updated_value,
  }));
}

export async function getAuditPage(
  baseUrl: string,
  page: number,
  signal: AbortSignal,
  type?: string,
) {
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new Error("Invalid audit page.");
  }
  const session = await getSession();
  if (!baseUrl || !session?.user?.id || !session.backendAccessToken?.trim()) {
    throw new Error("Request requires an authenticated session.");
  }
  signal.throwIfAborted();
  const typeFilter = type ? `&type=${encodeURIComponent(type)}` : "";
  const response = await fetchJson<{ data?: BackendAudit[] | null }>(
    `${baseUrl.replace(/\/+$/, "")}/audits?limit=${AUDIT_PAGE_SIZE}&page=${page}${typeFilter}`,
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
