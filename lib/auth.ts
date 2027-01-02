// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import "server-only";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import {
  createOAuthProvider,
  getAuthConfiguration,
  getAuthProviderKey,
} from "./auth-configuration";
import {
  createOAuthUser,
  getBackendProfile,
  loginWithCredentials,
  refreshBackendTokens,
} from "./backend-auth";

export function isAuthConfigured() {
  return getAuthConfiguration().configured;
}

export function getAuthOptions(): NextAuthOptions {
  const config = getAuthConfiguration();
  const providerKey = getAuthProviderKey(config.mode);

  return {
    secret: process.env.NEXTAUTH_SECRET,
    providers: !config.configured
      ? []
      : config.mode === "credentials"
        ? [
            CredentialsProvider({
              name: "Username and password",
              credentials: {
                username: { label: "Username", type: "text" },
                password: { label: "Password", type: "password" },
              },
              async authorize(credentials) {
                const result = await loginWithCredentials(
                  credentials,
                  process.env.LICENSEDB_API_URL!,
                );
                return result
                  ? { ...result.user, backendTokens: result.tokens }
                  : null;
              },
            }),
          ]
        : [createOAuthProvider()],
    session: {
      strategy: "jwt",
      maxAge: 8 * 60 * 60,
    },
    callbacks: {
      async signIn({ account, user }) {
        if (account?.provider !== "oauth") return true;
        if (!config.configured || !account.id_token) return false;
        try {
          await createOAuthUser(
            account.id_token,
            process.env.LICENSEDB_API_URL!,
          );
          const profile = await getBackendProfile(
            account.id_token,
            process.env.LICENSEDB_API_URL!,
          );
          user.role = profile.role;
          return true;
        } catch {
          return false;
        }
      },
      async jwt({ token, user, account }) {
        if (user && account) {
          token.sub = `${account.provider}:${user.id}`;
          token.authMode = config.mode ?? undefined;
          token.authProvider = providerKey;
          token.backendTokens = user.backendTokens;
          token.oauthIdToken =
            config.mode === "oauth" ? account.id_token : undefined;
          token.role = user.role;
        }
        if (
          token.authMode !== config.mode ||
          token.authProvider !== providerKey
        )
          return {};
        if (
          token.backendTokens &&
          Date.now() >= token.backendTokens.expiresAt - 30_000
        ) {
          try {
            token.backendTokens = await refreshBackendTokens(
              token.backendTokens,
              process.env.LICENSEDB_API_URL!,
            );
          } catch {
            return {};
          }
        }
        return token;
      },
      session({ session, token }) {
        if (session.user) {
          session.user.id = token.sub ?? "";
          if (!token.sub) {
            session.user.name = null;
            session.user.email = null;
            session.user.image = null;
          }
        }
        session.backendAccessToken = token.sub
          ? token.authMode === "oauth"
            ? token.oauthIdToken
            : token.backendTokens?.accessToken
          : undefined;
        return session;
      },
    },
  };
}
