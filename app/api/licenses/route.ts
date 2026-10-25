// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, fetchJson } from "@/lib/api";
import { selectLicenses } from "@/lib/license-search";

type BackendLicense = {
  id?: unknown;
  spdx_id?: unknown;
  spdxid?: unknown;
  shortname?: unknown;
  fullname?: unknown;
  full_name?: unknown;
  text?: unknown;
  url?: unknown;
  notes?: unknown;
  source?: unknown;
  risk?: unknown;
  copyleft?: unknown;
  OSIapproved?: unknown;
  text_updatable?: unknown;
  active?: unknown;
};

function asLicense(value: BackendLicense) {
  return {
    id: typeof value.id === "string" ? value.id : "",
    spdxId:
      typeof value.spdx_id === "string"
        ? value.spdx_id
        : typeof value.spdxid === "string"
          ? value.spdxid
          : "",
    shortName: typeof value.shortname === "string" ? value.shortname : "",
    fullName:
      typeof value.fullname === "string"
        ? value.fullname
        : typeof value.full_name === "string"
          ? value.full_name
          : "",
    text: typeof value.text === "string" ? value.text : "",
    url: typeof value.url === "string" ? value.url : "",
    notes: typeof value.notes === "string" ? value.notes : "",
    source: typeof value.source === "string" ? value.source : "",
    risk:
      typeof value.risk === "number" && Number.isFinite(value.risk)
        ? value.risk
        : null,
    copyleft: typeof value.copyleft === "boolean" ? value.copyleft : false,
    osiApproved:
      typeof value.OSIapproved === "boolean" ? value.OSIapproved : false,
    textUpdatable:
      typeof value.text_updatable === "boolean" ? value.text_updatable : false,
    active: typeof value.active === "boolean" ? value.active : true,
  };
}

export async function GET(request: NextRequest) {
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

  const page = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const limit = Number(request.nextUrl.searchParams.get("limit") ?? "10");
  const search = request.nextUrl.searchParams.get("search") ?? "";
  const sortBy = request.nextUrl.searchParams.get("sortBy");
  const sortOrder = request.nextUrl.searchParams.get("sortOrder");
  const risk = request.nextUrl.searchParams.get("risk");
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    (sortBy !== null && sortBy !== "shortname" && sortBy !== "risk") ||
    (sortOrder !== null && sortOrder !== "asc" && sortOrder !== "desc") ||
    (risk !== null && !/^[0-5](,[0-5])*$/.test(risk))
  ) {
    return NextResponse.json(
      { error: "Invalid license query" },
      { status: 400 },
    );
  }

  try {
    const fetchPage = async (backendPage: number, backendLimit: number) => {
      const query = new URLSearchParams({
        active: "true",
        page: String(backendPage),
        limit: String(backendLimit),
        sort_by: "shortname",
        order_by: sortOrder === "desc" && sortBy !== "risk" ? "desc" : "asc",
      });
      if (search) query.set("search", search);
      const response = await fetchJson<{
        data?: BackendLicense[] | null;
        paginationmeta?: { resource_count?: unknown };
      }>(`${baseUrl.replace(/\/+$/, "")}/licenses?${query}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
        signal: request.signal,
      });
      const count = response.paginationmeta?.resource_count;
      if (
        !Number.isSafeInteger(count) ||
        typeof count !== "number" ||
        count < 0 ||
        (!Array.isArray(response.data) &&
          !(count === 0 && response.data == null))
      ) {
        throw new Error("Invalid license response");
      }
      return { data: (response.data ?? []).map(asLicense), count };
    };

    let data: ReturnType<typeof asLicense>[];
    let resourceCount: number;
    if (risk !== null || sortBy === "risk") {
      const batchSize = 100;
      const first = await fetchPage(1, batchSize);
      const licenses = [...first.data];
      for (let backendPage = 2; licenses.length < first.count; backendPage++) {
        const next = await fetchPage(backendPage, batchSize);
        if (!next.data.length || next.count !== first.count) {
          throw new Error("License data changed while loading");
        }
        licenses.push(...next.data);
      }
      const selected = selectLicenses(licenses, {
        risks: risk ? risk.split(",").map(Number) : [],
        sortByRisk: sortBy === "risk",
        descending: sortOrder === "desc",
        page,
        limit,
      });
      data = selected.data;
      resourceCount = selected.resourceCount;
    } else {
      const response = await fetchPage(page, limit);
      data = response.data;
      resourceCount = response.count;
    }

    return NextResponse.json(
      {
        data,
        pagination: {
          resourceCount,
          totalPages: Math.max(1, Math.ceil(resourceCount / limit)),
          page,
          limit,
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "License data request failed:",
      error instanceof ApiError
        ? `HTTP ${error.status}`
        : "request or response error",
    );
    const status = error instanceof ApiError ? error.status : 502;
    return NextResponse.json({ error: "Unable to load licenses" }, { status });
  }
}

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
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Invalid license details" },
      { status: 400 },
    );
  }

  try {
    const response = await fetchJson<{ data?: BackendLicense[] }>(
      `${baseUrl.replace(/\/+$/, "")}/licenses`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
    return NextResponse.json(
      { data: response.data?.map(asLicense) ?? [] },
      { status: 201 },
    );
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 502;
    return NextResponse.json({ error: "Unable to create license" }, { status });
  }
}
