// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type {
  BackendUsersResponse,
  UserCreate,
  UserCreateForm,
  UsersData,
  UsersLoadError,
} from "@/types/users";

export function getUsersLoadError(status?: number): UsersLoadError {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  return "unavailable";
}

export function toUsersData(
  response: BackendUsersResponse,
): UsersData & { total: number } {
  const total = response.paginationmeta?.resource_count;
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error("Invalid users pagination count");
  }
  const users =
    response.data === null
      ? []
      : response.data.map((user) => ({
          id: user.id,
          username: user.user_name,
          displayName: user.display_name,
          email: user.user_email,
          accessLevel: user.user_level,
        }));
  return { users, total };
}

export function parseUserCreate(form: UserCreateForm): UserCreate | null {
  const { username, displayName, email, accessLevel, password } = form;
  if (
    !username.trim() ||
    !displayName.trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    (accessLevel !== "USER" && accessLevel !== "ADMIN") ||
    password.length < 8
  )
    return null;
  return {
    user_name: username.trim(),
    display_name: displayName.trim(),
    user_email: email.trim(),
    user_level: accessLevel,
    user_password: password,
  };
}
