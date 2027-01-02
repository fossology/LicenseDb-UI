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
import type { UserRole } from "@/lib/backend-auth";
import en from "@/messages/en.json";
import de from "@/messages/de.json";

const internationalize = createMiddleware(routing);
const routePermissions: Record<string, readonly UserRole[]> = {
  "/users": ["ADMIN", "SUPER_ADMIN"],
};

export default async function proxy(request: NextRequest) {
  const response = internationalize(request);
  const match = /^\/(en|de)(\/.*)?$/.exec(request.nextUrl.pathname);
  if (!match || response.status >= 300) return response;

  const path = (match[2] ?? "/").replace(/\/+$/, "") || "/";
  const requiredRoles = Object.entries(routePermissions).find(
    ([route]) => path === route || path.startsWith(`${route}/`),
  )?.[1];
  if (!requiredRoles) return response;

  const config = getAuthConfiguration();
  if (!config.configured) return response;
  const token = await getToken({ req: request });
  if (
    !token?.sub ||
    token.authMode !== config.mode ||
    token.authProvider !== getAuthProviderKey(config.mode)
  ) {
    return response;
  }
  if (token.role && requiredRoles.includes(token.role)) return response;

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
