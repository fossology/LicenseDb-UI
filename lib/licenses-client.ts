// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { fetchAuthenticated } from "@/lib/authenticated-client";
import { toLicense } from "@/lib/licenses-data";
import { validateLicenses, type TransferLicense } from "@/lib/license-transfer";
import type {
  BackendLicense,
  LicensePayload,
  LicensePreview,
  ObligationPreview,
  SimilarLicense,
} from "@/types/licenses";

export type LicenseListQuery = {
  page: number;
  limit: number;
  search: string;
  sortOrder: "asc" | "desc";
};

export type LicenseImportResult = {
  status: number;
  shortname?: string;
  id?: string;
  message?: string;
  error?: string;
};

export async function getLicenses(baseUrl: string, query: LicenseListQuery) {
  const params = new URLSearchParams({
    active: "true",
    page: String(query.page),
    limit: String(query.limit),
    sort_by: "shortname",
    order_by: query.sortOrder,
  });
  if (query.search.trim()) params.set("search", query.search.trim());
  const response = await fetchAuthenticated<{
    data: BackendLicense[] | null;
    paginationmeta: { resource_count: number };
  }>(baseUrl, `licenses?${params}`);
  const count = response.paginationmeta?.resource_count;
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    (!Array.isArray(response.data) && !(count === 0 && response.data == null))
  )
    throw new Error("Invalid license list response.");
  return {
    data: (response.data ?? []).map(toLicense),
    pagination: {
      resourceCount: count,
      totalPages: Math.max(1, Math.ceil(count / query.limit)),
      page: query.page,
      limit: query.limit,
    },
  };
}

export async function getLicense(baseUrl: string, id: string) {
  const response = await fetchAuthenticated<{ data: BackendLicense[] | null }>(
    baseUrl,
    `licenses/${encodeURIComponent(id)}`,
  );
  const license = response.data?.[0];
  if (!license) throw new Error("License not found.");
  if (
    !Array.isArray(license.obligation_ids) ||
    !license.external_ref ||
    typeof license.external_ref !== "object" ||
    Array.isArray(license.external_ref)
  )
    throw new Error(
      "License detail is missing obligation or external reference data.",
    );
  return toLicense(license);
}

export async function getLicensePreviews(baseUrl: string) {
  const response = await fetchAuthenticated<{
    licenses: LicensePreview[] | null;
  }>(baseUrl, "licenses/preview?active=true");
  if (
    response.licenses !== null &&
    (!Array.isArray(response.licenses) ||
      !response.licenses.every(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.shortname === "string",
      ))
  )
    throw new Error("Invalid license preview response.");
  return response.licenses ?? [];
}

export async function getObligationPreviews(baseUrl: string) {
  const response = await fetchAuthenticated<{
    data: ObligationPreview[] | null;
  }>(baseUrl, "obligations/preview?active=true");
  if (
    response.data !== null &&
    (!Array.isArray(response.data) ||
      !response.data.every(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.topic === "string" &&
          typeof item.type === "string",
      ))
  )
    throw new Error("Invalid obligation preview response.");
  return response.data ?? [];
}

export async function saveLicense(
  baseUrl: string,
  id: string | undefined,
  payload: LicensePayload,
) {
  await fetchAuthenticated(
    baseUrl,
    id ? `licenses/${encodeURIComponent(id)}` : "licenses",
    {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function deactivateLicense(baseUrl: string, id: string) {
  const response = await fetchAuthenticated<{
    data: { id: string; active: boolean }[];
  }>(baseUrl, `licenses/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    // The backend merges external_ref on every PATCH; an empty object preserves it.
    body: JSON.stringify({ active: false, external_ref: {} }),
  });
  if (response.data?.[0]?.id !== id || response.data[0].active !== false) {
    throw new Error("License deactivation could not be confirmed.");
  }
}

export async function getSimilarLicenses(
  baseUrl: string,
  text: string,
  signal: AbortSignal,
) {
  const response = await fetchAuthenticated<{ data: SimilarLicense[] | null }>(
    baseUrl,
    "licenses/similarity",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    },
  );
  if (
    response.data !== null &&
    (!Array.isArray(response.data) ||
      !response.data.every(
        (item) =>
          item &&
          typeof item.id === "string" &&
          (typeof item.shortname === "string" || item.shortname === null) &&
          typeof item.similarity === "number" &&
          Number.isFinite(item.similarity) &&
          item.similarity >= 0 &&
          item.similarity <= 1,
      ))
  )
    throw new Error("Invalid similarity response.");
  return response.data ?? [];
}

export async function exportLicenses(baseUrl: string) {
  const data = await fetchAuthenticated<TransferLicense[] | null>(
    baseUrl,
    "licenses/export",
  );
  if (
    data !== null &&
    (!Array.isArray(data) ||
      !data.every(
        (item) => item && typeof item === "object" && !Array.isArray(item),
      ))
  )
    throw new Error("Invalid export response.");
  return data ?? [];
}

export async function importLicenses(
  baseUrl: string,
  input: TransferLicense[],
  allowOverwrite: boolean,
) {
  const licenses = validateLicenses(input);
  if (!allowOverwrite && licenses.some((license) => license.id != null))
    throw new Error("Importing IDs requires overwrite permission.");
  const form = new FormData();
  form.append(
    "file",
    new Blob([JSON.stringify(licenses)], { type: "application/json" }),
    "licenses.json",
  );
  const response = await fetchAuthenticated<{ data: LicenseImportResult[] }>(
    baseUrl,
    "licenses/import",
    {
      method: "POST",
      body: form,
    },
  );
  if (
    !Array.isArray(response.data) ||
    response.data.length !== licenses.length ||
    !response.data.every((item) => item && typeof item.status === "number")
  )
    throw new Error("Invalid import response.");
  return response.data;
}
