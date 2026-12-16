// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export async function checkUsersAccess(baseUrl: string, token: string) {
  const response = await fetch(
    `${baseUrl.replace(/\/+$/, "")}/users?active=true&page=1&limit=1`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    },
  );
  return response.status;
}
