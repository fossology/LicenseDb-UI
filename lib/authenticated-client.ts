// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { getSession } from "next-auth/react";
import { fetchJson } from "@/lib/api";

export async function fetchAuthenticated<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
) {
  const session = await getSession();
  if (!baseUrl || !session?.user?.id || !session.backendAccessToken?.trim()) {
    throw new Error("Request requires an authenticated session.");
  }

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${session.backendAccessToken}`);
  return fetchJson<T>(`${baseUrl.replace(/\/+$/, "")}/${path}`, {
    ...options,
    headers,
    cache: "no-store",
    redirect: "error",
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(10_000)])
      : AbortSignal.timeout(10_000),
  });
}

export async function postAuthenticated(
  baseUrl: string,
  path: string,
  body: object,
) {
  await fetchAuthenticated(baseUrl, path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
