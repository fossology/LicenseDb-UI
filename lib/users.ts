// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import { fetchJson } from "@/lib/api";
import { toUsersData } from "@/lib/users-data";
import type { BackendUsersResponse, UserCreate } from "@/types/users";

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

export async function createUser(
  baseUrl: string,
  token: string,
  user: UserCreate,
) {
  if (!token.trim()) throw new Error("Users token missing.");
  await fetchJson(`${baseUrl.replace(/\/+$/, "")}/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(user),
    cache: "no-store",
  });
}
