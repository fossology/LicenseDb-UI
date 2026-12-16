// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export type UsersData = {
  users: {
    id: string;
    username: string;
    displayName: string | null;
    email: string | null;
    accessLevel: string | null;
  }[];
};

export type BackendUser = {
  id: string;
  user_name: string;
  display_name: string | null;
  user_email: string | null;
  user_level: string | null;
};

export type BackendUsersResponse = {
  data: BackendUser[] | null;
};

export type UsersLoadError = "unauthorized" | "forbidden" | "unavailable";

export type UserLevel = "USER" | "ADMIN" | "SUPER_ADMIN";

export type UserCreate = {
  user_name: string;
  display_name: string;
  user_email: string;
  user_level: Exclude<UserLevel, "SUPER_ADMIN">;
  user_password: string;
};
