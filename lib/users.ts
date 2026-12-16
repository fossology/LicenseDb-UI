// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import { fetchJson } from "@/lib/api";
import { toUsersData } from "@/lib/users-data";
import type {
  BackendUserCountResponse,
  BackendUsersResponse,
} from "@/types/users";

export async function getUsers(
  baseUrl: string,
  token: string,
  page: number,
  limit: number,
) {
  if (!token.trim()) throw new Error("Users token missing.");
  const url = `${baseUrl.replace(/\/+$/, "")}/users?active=true&page=${page}&limit=${limit}`;
  const response = await fetchJson<BackendUsersResponse>(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return toUsersData(response);
}

export async function getActiveUsersCount(baseUrl: string, token: string) {
  if (!token.trim()) throw new Error("Users token missing.");
  const response = await fetchJson<BackendUserCountResponse>(
    `${baseUrl.replace(/\/+$/, "")}/dashboard`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    },
  );
  if (
    !response ||
    !response.data ||
    response.data.users_count === null ||
    !Number.isSafeInteger(response.data.users_count) ||
    response.data.users_count < 0
  ) {
    throw new Error("Invalid active user count");
  }
  return response.data.users_count;
}
