// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import { fetchJson } from "@/lib/api";
import type { ClientsResponse } from "@/types/clients";

export async function getClients(baseUrl: string, token: string) {
  if (!token.trim()) throw new Error("Clients token missing.");
  const response = await fetchJson<ClientsResponse>(
    `${baseUrl.replace(/\/+$/, "")}/oidcClients`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!Array.isArray(response.data)) throw new Error("Invalid client response");
  return response.data;
}
