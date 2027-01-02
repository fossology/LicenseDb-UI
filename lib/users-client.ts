// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { postAuthenticated } from "@/lib/authenticated-client";
import type { UserCreate } from "@/types/users";

export async function createUser(baseUrl: string, user: UserCreate) {
  await postAuthenticated(baseUrl, "users", user);
}
