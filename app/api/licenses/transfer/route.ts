// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, fetchJson } from "@/lib/api";
import { validateLicenses } from "@/lib/license-transfer";

async function backend(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const accessToken =
    token?.authMode === "oauth"
      ? token.oauthIdToken
      : token?.backendTokens?.accessToken;
  if (!accessToken) return { error: "Unauthenticated", status: 401 } as const;
  if (!process.env.LICENSEDB_API_URL)
    return { error: "Backend unavailable", status: 503 } as const;
  return {
    url: process.env.LICENSEDB_API_URL.replace(/\/+$/, ""),
    headers: { Authorization: `Bearer ${accessToken}` },
  };
}

export async function GET(request: NextRequest) {
  const api = await backend(request);
  if ("error" in api)
    return NextResponse.json({ error: api.error }, { status: api.status });
  try {
    const data = await fetchJson<unknown>(`${api.url}/licenses/export`, {
      headers: api.headers,
      cache: "no-store",
      signal: request.signal,
    });
    if (
      data !== null &&
      (!Array.isArray(data) ||
        !data.every(
          (item: unknown) =>
            item && typeof item === "object" && !Array.isArray(item),
        ))
    )
      throw new Error("Invalid export response");
    return NextResponse.json(data ?? [], {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error(
      "License export failed:",
      error instanceof ApiError
        ? `HTTP ${error.status}`
        : "request or response error",
    );
    return NextResponse.json(
      { error: "Unable to export licenses" },
      { status: error instanceof ApiError ? error.status : 502 },
    );
  }
}

export async function POST(request: NextRequest) {
  const api = await backend(request);
  if ("error" in api)
    return NextResponse.json({ error: api.error }, { status: api.status });
  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    !("licenses" in body) ||
    !("allowOverwrite" in body) ||
    typeof body.allowOverwrite !== "boolean"
  )
    return NextResponse.json(
      { error: "Invalid import request" },
      { status: 400 },
    );

  let licenses;
  try {
    licenses = validateLicenses(body.licenses);
  } catch {
    return NextResponse.json(
      { error: "Invalid license data" },
      { status: 400 },
    );
  }
  if (!body.allowOverwrite && licenses.some((license) => license.id != null))
    return NextResponse.json(
      { error: "Importing IDs requires overwrite permission" },
      { status: 400 },
    );

  const form = new FormData();
  form.append(
    "file",
    new Blob([JSON.stringify(licenses)], { type: "application/json" }),
    "licenses.json",
  );
  try {
    const result = await fetchJson<{ data?: unknown }>(
      `${api.url}/licenses/import`,
      {
        method: "POST",
        headers: api.headers,
        body: form,
        cache: "no-store",
        signal: request.signal,
      },
    );
    if (
      !Array.isArray(result.data) ||
      result.data.length !== licenses.length ||
      !result.data.every(
        (item: unknown) =>
          item &&
          typeof item === "object" &&
          "status" in item &&
          typeof item.status === "number",
      )
    )
      throw new Error("Invalid import response");
    return NextResponse.json(
      { data: result.data },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "License import failed:",
      error instanceof ApiError
        ? `HTTP ${error.status}`
        : "request or response error",
    );
    return NextResponse.json(
      { error: "Unable to confirm import results" },
      { status: error instanceof ApiError ? error.status : 502 },
    );
  }
}
