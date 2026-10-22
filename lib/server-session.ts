// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import { getServerSession } from "next-auth";
import { getAuthOptions, isAuthConfigured } from "@/lib/auth";

export async function getBackendSession() {
  if (!isAuthConfigured()) return null;

  const options = getAuthOptions();
  return getServerSession({
    ...options,
    callbacks: {
      ...options.callbacks,
      async session(params) {
        const session = await options.callbacks!.session!(params);
        return {
          ...session,
          user: { ...session.user, id: params.token.sub ?? "" },
          backendAccessToken:
            params.token.authMode === "oauth"
              ? params.token.oauthIdToken
              : params.token.backendTokens?.accessToken,
        };
      },
    },
  });
}
