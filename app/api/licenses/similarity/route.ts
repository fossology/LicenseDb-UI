// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, fetchJson } from "@/lib/api";

export async function POST(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const accessToken =
    token?.authMode === "oauth"
      ? token.oauthIdToken
      : token?.backendTokens?.accessToken;
  const baseUrl = process.env.LICENSEDB_API_URL;
  if (!accessToken)
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!baseUrl)
    return NextResponse.json({ error: "Backend unavailable" }, { status: 503 });

  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    !("text" in body) ||
    typeof body.text !== "string" ||
    !body.text.trim()
  ) {
    return NextResponse.json({ error: "Invalid text" }, { status: 400 });
  }

  try {
    const result = await fetchJson<{ data: unknown }>(
      `${baseUrl.replace(/\/+$/, "")}/licenses/similarity`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: body.text }),
        cache: "no-store",
        signal: request.signal,
      },
    );
    if (
      result.data !== null &&
      (!Array.isArray(result.data) ||
        !result.data.every(
          (item: unknown) =>
            typeof item === "object" &&
            item !== null &&
            "id" in item &&
            typeof item.id === "string" &&
            "shortname" in item &&
            (typeof item.shortname === "string" || item.shortname === null) &&
            "similarity" in item &&
            typeof item.similarity === "number" &&
            Number.isFinite(item.similarity) &&
            item.similarity >= 0 &&
            item.similarity <= 1,
        ))
    )
      throw new Error("Invalid similarity response");
    return NextResponse.json(
      { data: result.data ?? [] },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "License similarity request failed:",
      error instanceof ApiError
        ? `HTTP ${error.status}`
        : "request or response error",
    );
    return NextResponse.json(
      { error: "Unable to find similar licenses" },
      { status: error instanceof ApiError ? error.status : 502 },
    );
  }
}
