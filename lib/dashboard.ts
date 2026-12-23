// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import { fetchJson } from "@/lib/api";
import { AUDIT_PAGE_SIZE, toDashboardData } from "@/lib/dashboard-data";
import type {
  BackendAudit,
  BackendDashboard,
  DashboardData,
} from "@/types/dashboard";

export async function getDashboardData(
  baseUrl: string,
  accessToken: string,
): Promise<DashboardData> {
  if (!accessToken?.trim()) {
    throw new Error("Dashboard token missing.");
  }
  const apiUrl = baseUrl.replace(/\/+$/, "");
  const headers = { Authorization: `Bearer ${accessToken}` };
  const [dashboard, audits] = await Promise.all([
    fetchJson<{ data?: BackendDashboard | null }>(`${apiUrl}/dashboard`, {
      headers,
      cache: "no-store",
    }),
    fetchJson<{ data?: BackendAudit[] | null }>(
      `${apiUrl}/audits?limit=${AUDIT_PAGE_SIZE}&page=1`,
      {
        headers,
        cache: "no-store",
      },
    ),
  ]);

  return toDashboardData(dashboard.data, audits.data);
}
