// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { ApiError } from "@/lib/api";
import {
  getAuthenticatedHeaders,
  postAuthenticated,
} from "@/lib/authenticated-client";

export async function createClient(
  baseUrl: string,
  clientId: string,
  description: string,
) {
  await postAuthenticated(baseUrl, "oidcClients", { clientId, description });
}

export async function revokeClient(baseUrl: string, clientId: string) {
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/oidcClients`, {
    method: "DELETE",
    headers: await getAuthenticatedHeaders(baseUrl),
    body: JSON.stringify({ clientId }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new ApiError(response.status, response.statusText);
}
