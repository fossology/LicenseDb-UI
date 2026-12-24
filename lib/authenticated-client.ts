// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { getSession } from "next-auth/react";
import { ApiError } from "@/lib/api";

let sessionRequest: ReturnType<typeof getSession> | undefined;

export async function fetchAuthenticatedResponse(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
) {
  sessionRequest ??= getSession().finally(() => {
    sessionRequest = undefined;
  });
  const session = await sessionRequest;
  if (!baseUrl || !session?.user?.id || !session.backendAccessToken?.trim()) {
    throw new Error("Request requires an authenticated session.");
  }

  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${session.backendAccessToken}`);
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/${path}`, {
    ...options,
    headers,
    cache: "no-store",
    redirect: "error",
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(10_000)])
      : AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new ApiError(response.status, response.statusText);
  return response;
}

export async function fetchAuthenticated<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
) {
  const response = await fetchAuthenticatedResponse(baseUrl, path, options);
  return response.json() as Promise<T>;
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
