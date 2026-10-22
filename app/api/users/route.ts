// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { ApiError } from "@/lib/api";
import { isAuthConfigured } from "@/lib/auth";
import { getBackendSession } from "@/lib/server-session";
import { createUser } from "@/lib/users";
import { parseUserCreate } from "@/lib/users-data";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (!isAuthConfigured())
    return Response.json(
      { error: "Authentication is not configured" },
      { status: 503, headers },
    );
  if (
    request.headers.get("origin") !== new URL(process.env.NEXTAUTH_URL!).origin
  ) {
    return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  }
  const session = await getBackendSession();
  if (!session?.user?.id)
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  if (!session.backendAccessToken || !process.env.LICENSEDB_API_URL) {
    console.error(
      "User creation unavailable: backend configuration or access token missing.",
    );
    return Response.json(
      { error: "User creation unavailable" },
      { status: 503, headers },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid user details" },
      { status: 400, headers },
    );
  }
  const user = parseUserCreate(body);
  if (!user)
    return Response.json(
      { error: "Invalid user details" },
      { status: 400, headers },
    );
  try {
    await createUser(
      process.env.LICENSEDB_API_URL,
      session.backendAccessToken,
      user,
    );
    return Response.json({ created: true }, { status: 201, headers });
  } catch (error) {
    console.error(
      "User creation failed:",
      error instanceof ApiError
        ? `HTTP ${error.status}`
        : "request or response error",
    );
    const status =
      error instanceof ApiError && error.status >= 400 && error.status < 600
        ? error.status
        : 502;
    return Response.json(
      { error: "Unable to create user" },
      { status, headers },
    );
  }
}
