// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import type { DefaultSession } from "next-auth";
import type { AuthMode } from "@/lib/auth-configuration";
import type { BackendTokens, UserRole } from "@/lib/backend-auth";

declare module "next-auth" {
  interface User {
    backendTokens?: BackendTokens;
    role?: UserRole;
  }

  interface Session {
    user: { id: string } & DefaultSession["user"];
    backendAccessToken?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    authMode?: AuthMode;
    authProvider?: string;
    backendTokens?: BackendTokens;
    oauthIdToken?: string;
    role?: UserRole;
  }
}
