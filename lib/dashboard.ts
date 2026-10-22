// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import { fetchJson } from "@/lib/api";
import { toDashboardData } from "@/lib/dashboard-data";
import type {
  BackendAudit,
  BackendDashboard,
  DashboardData,
} from "@/types/dashboard";

type ApiLink = { href?: unknown; request_method?: unknown };
type ApiCollection = {
  data?: {
    authenticated?: { _links?: Record<string, ApiLink | null> };
    unAuthenticated?: { _links?: Record<string, ApiLink | null> };
  };
};

export class DashboardAccessError extends Error {
  constructor() {
    super("Dashboard endpoints are not advertised as public.");
    this.name = "DashboardAccessError";
  }
}

export async function getDashboardData(
  baseUrl: string,
  accessToken?: string,
): Promise<DashboardData> {
  const apiUrl = baseUrl.replace(/\/+$/, "");
  if (!accessToken) {
    const collection = await fetchJson<ApiCollection>(
      `${apiUrl}/apiCollection`,
      { cache: "no-store" },
    );
    const publicLinks = collection?.data?.unAuthenticated?._links;
    const protectedLinks = collection?.data?.authenticated?._links;
    const endpoints = [
      { name: "GetDashboardData", path: "dashboard" },
      { name: "GetAllAudit", path: "audits" },
    ];
    if (
      !publicLinks ||
      typeof publicLinks !== "object" ||
      Array.isArray(publicLinks) ||
      !protectedLinks ||
      typeof protectedLinks !== "object" ||
      Array.isArray(protectedLinks) ||
      !endpoints.every(({ name, path }) => {
        const link = publicLinks[name];
        return (
          link?.href === new URL(`${apiUrl}/${path}`).pathname &&
          link.request_method === "get" &&
          !protectedLinks[name]
        );
      })
    ) {
      throw new DashboardAccessError();
    }
  }

  const headers = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : undefined;
  const [dashboard, audits] = await Promise.all([
    fetchJson<{ data?: BackendDashboard | null }>(`${apiUrl}/dashboard`, {
      headers,
      cache: "no-store",
    }),
    fetchJson<{ data?: BackendAudit[] | null }>(
      `${apiUrl}/audits?limit=7&page=1`,
      {
        headers,
        cache: "no-store",
      },
    ),
  ]);

  return toDashboardData(dashboard.data, audits.data);
}
