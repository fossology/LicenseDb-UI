// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { fetchJson } from "@/lib/api";

export type AuditChange = {
  id: string;
  field: string;
  oldValue: string | null;
  updatedValue: string | null;
};

export async function getAuditChanges(
  baseUrl: string,
  token: string,
  auditId: string,
): Promise<AuditChange[]> {
  if (!token.trim() || !auditId.trim())
    throw new Error("Audit token or ID missing.");
  const response = await fetchJson<{ data?: unknown }>(
    `${baseUrl.replace(/\/+$/, "")}/audits/${encodeURIComponent(auditId)}/changes`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
  );
  if (!Array.isArray(response.data)) throw new Error("Invalid audit response.");
  return response.data.map((change: unknown) => {
    if (!change || typeof change !== "object")
      throw new Error("Invalid audit change.");
    const entry = change as Record<string, unknown>;
    if (
      typeof entry.id !== "string" ||
      typeof entry.field !== "string" ||
      (entry.old_value !== null && typeof entry.old_value !== "string") ||
      (entry.updated_value !== null && typeof entry.updated_value !== "string")
    ) {
      throw new Error("Invalid audit change.");
    }
    return {
      id: entry.id,
      field: entry.field,
      oldValue: entry.old_value,
      updatedValue: entry.updated_value,
    };
  });
}
