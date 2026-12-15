// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { getServerSession } from "next-auth";
import { ApiError } from "@/lib/api";
import { getAuditChanges } from "@/lib/audit-changes";
import { getAuthOptions, isAuthConfigured } from "@/lib/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!isAuthConfigured()) {
    return Response.json(
      { error: "Authentication is not configured" },
      { status: 503, headers },
    );
  }
  const options = getAuthOptions();
  const session = await getServerSession({
    ...options,
    callbacks: {
      ...options.callbacks,
      async session(params) {
        const userSession = await options.callbacks!.session!(params);
        return {
          ...userSession,
          user: { ...userSession.user, id: params.token.sub ?? "" },
          backendAccessToken:
            params.token.authMode === "oauth"
              ? params.token.oauthIdToken
              : params.token.backendTokens?.accessToken,
        };
      },
    },
  });
  if (!session?.user?.id)
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  if (!session.backendAccessToken || !process.env.LICENSEDB_API_URL) {
    return Response.json(
      { error: "Backend unavailable" },
      { status: 503, headers },
    );
  }
  const { id } = await params;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return Response.json(
      { error: "Invalid audit ID" },
      { status: 400, headers },
    );
  }
  try {
    const data = await getAuditChanges(
      process.env.LICENSEDB_API_URL,
      session.backendAccessToken,
      id,
    );
    return Response.json({ data }, { headers });
  } catch (error) {
    console.error(
      "Audit changes request failed:",
      error instanceof ApiError
        ? `HTTP ${error.status}`
        : "request or response error",
    );
    return Response.json(
      { error: "Unable to load change history" },
      { status: error instanceof ApiError ? error.status : 502, headers },
    );
  }
}
