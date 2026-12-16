// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type {
  BackendUsersResponse,
  UserCreate,
  UsersData,
  UsersLoadError,
} from "@/types/users";

export function getUsersLoadError(status?: number): UsersLoadError {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  return "unavailable";
}

export function toUsersData(response: BackendUsersResponse): UsersData {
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
  return { users };
}

export function parseUserCreate(form: FormData): UserCreate | null {
  const username = form.get("username");
  const displayName = form.get("displayName");
  const email = form.get("email");
  const level = form.get("accessLevel");
  const password = form.get("password");
  if (
    typeof username !== "string" ||
    !username.trim() ||
    typeof displayName !== "string" ||
    !displayName.trim() ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    (level !== "USER" && level !== "ADMIN") ||
    typeof password !== "string" ||
    password.length < 8
  )
    return null;
  return {
    user_name: username.trim(),
    display_name: displayName.trim(),
    user_email: email.trim(),
    user_level: level,
    user_password: password,
  };
}
