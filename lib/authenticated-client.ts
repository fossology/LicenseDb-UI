// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { getSession } from "next-auth/react";
import { fetchJson } from "@/lib/api";

export async function getAuthenticatedHeaders(baseUrl: string) {
  const session = await getSession();
  if (!baseUrl || !session?.user?.id || !session.backendAccessToken?.trim()) {
    throw new Error("Request requires an authenticated session.");
  }
  return {
    Authorization: `Bearer ${session.backendAccessToken}`,
    "Content-Type": "application/json",
  };
}

export async function postAuthenticated(
  baseUrl: string,
  path: string,
  body: object,
) {
  await fetchJson(`${baseUrl.replace(/\/+$/, "")}/${path}`, {
    method: "POST",
    headers: await getAuthenticatedHeaders(baseUrl),
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}
