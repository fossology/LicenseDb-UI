// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type { UserCreate, UsersData, UsersLoadError } from "@/types/users";

export function getUsersLoadError(status?: number): UsersLoadError {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  return "unavailable";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function toUsersData(response: unknown): UsersData {
  if (
    !isRecord(response) ||
    (response.data !== null && !Array.isArray(response.data))
  ) {
    throw new Error("Invalid users response");
  }
  const rawUsers: unknown[] = response.data ?? [];
  const users = rawUsers.map((user) => {
    if (
      !isRecord(user) ||
      typeof user.id !== "string" ||
      !user.id ||
      typeof user.user_name !== "string" ||
      !user.user_name ||
      !(user.display_name === null || typeof user.display_name === "string") ||
      !(user.user_email === null || typeof user.user_email === "string") ||
      !(user.user_level === null || typeof user.user_level === "string")
    ) {
      throw new Error("Invalid user");
    }
    return {
      id: user.id,
      username: user.user_name,
      displayName: user.display_name,
      email: user.user_email,
      accessLevel: user.user_level,
    };
  });
  return { users };
}

export function parseUserCreate(value: unknown): UserCreate | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (
    typeof input.user_name !== "string" ||
    !input.user_name.trim() ||
    typeof input.display_name !== "string" ||
    !input.display_name.trim() ||
    typeof input.user_email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.user_email.trim()) ||
    (input.user_level !== "USER" && input.user_level !== "ADMIN") ||
    typeof input.user_password !== "string" ||
    input.user_password.length < 8
  )
    return null;
  return {
    user_name: input.user_name.trim(),
    display_name: input.display_name.trim(),
    user_email: input.user_email.trim(),
    user_level: input.user_level,
    user_password: input.user_password,
  };
}
