// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import createMiddleware from "next-intl/middleware";
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import {
  getAuthConfiguration,
  getAuthProviderKey,
} from "@/lib/auth-configuration";
import { checkUsersAccess } from "@/lib/users-access";
import en from "@/messages/en.json";
import de from "@/messages/de.json";

const internationalize = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const response = internationalize(request);
  const match = /^\/(en|de)\/users\/?$/.exec(request.nextUrl.pathname);
  if (
    !match ||
    response.status >= 300 ||
    !["GET", "HEAD"].includes(request.method)
  ) {
    return response;
  }

  const config = getAuthConfiguration();
  if (!config.configured || !process.env.LICENSEDB_API_URL) return response;
  const token = await getToken({ req: request });
  if (
    !token?.sub ||
    token.authMode !== config.mode ||
    token.authProvider !== getAuthProviderKey(config.mode)
  ) {
    return response;
  }

  if (
    token.authMode === "credentials" &&
    token.backendTokens &&
    Date.now() >= token.backendTokens.expiresAt - 30_000
  ) {
    try {
      const sessionResponse = await fetch(
        new URL("/api/auth/session", process.env.NEXTAUTH_URL),
        {
          headers: { cookie: request.headers.get("cookie") ?? "" },
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!sessionResponse.ok) throw new Error("Session refresh failed");
      const cookies = sessionResponse.headers.getSetCookie();
      if (!cookies.length)
        throw new Error("Session refresh did not set a cookie");
      const updatedRequest = new NextRequest(request.url, {
        headers: request.headers,
      });
      for (const cookie of new NextResponse(null, {
        headers: sessionResponse.headers,
      }).cookies.getAll()) {
        if (
          cookie.maxAge === 0 ||
          (cookie.expires &&
            (typeof cookie.expires === "number"
              ? cookie.expires
              : cookie.expires.getTime()) <= Date.now())
        ) {
          updatedRequest.cookies.delete(cookie.name);
        } else {
          updatedRequest.cookies.set(cookie.name, cookie.value);
        }
      }
      const refreshed = await getToken({ req: updatedRequest });
      if (
        refreshed?.sub &&
        refreshed.backendTokens &&
        Date.now() >= refreshed.backendTokens.expiresAt - 30_000
      ) {
        throw new Error("Refreshed session expires too soon");
      }
      const retry = NextResponse.redirect(request.url);
      retry.headers.set("Cache-Control", "private, no-store");
      for (const cookie of cookies) retry.headers.append("Set-Cookie", cookie);
      return retry;
    } catch (error) {
      console.error("Users session refresh failed:", error);
      return new NextResponse(
        "Unable to verify your session. Please try again.",
        {
          status: 503,
          headers: { "Cache-Control": "private, no-store" },
        },
      );
    }
  }

  const accessToken =
    token.authMode === "oauth"
      ? token.oauthIdToken
      : token.backendTokens?.accessToken;
  if (!accessToken) return response;
  try {
    // Check access before streaming so backend denials retain HTTP 403.
    const status = await checkUsersAccess(
      process.env.LICENSEDB_API_URL,
      accessToken,
    );
    if (status !== 403) return response;
  } catch (error) {
    console.error("Users authorization check failed:", error);
    return new NextResponse("Unable to verify access. Please try again.", {
      status: 503,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const message =
    match[1] === "de" ? de.UsersPage.forbidden : en.UsersPage.forbidden;
  return new NextResponse(`403 - Forbidden\n${message}`, {
    status: 403,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
