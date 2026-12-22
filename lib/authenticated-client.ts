// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { getSession } from "next-auth/react";
import { fetchJson } from "@/lib/api";

export async function postAuthenticated(
  baseUrl: string,
  path: string,
  body: object,
) {
  const session = await getSession();
  if (!baseUrl || !session?.user?.id || !session.backendAccessToken?.trim()) {
    throw new Error("Request requires an authenticated session.");
  }

  await fetchJson(`${baseUrl.replace(/\/+$/, "")}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.backendAccessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}
