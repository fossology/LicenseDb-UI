// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import {
  fetchAuthenticated,
  fetchAuthenticatedResponse,
} from "@/lib/authenticated-client";
import {
  validateObligations,
  type TransferObligation,
} from "@/lib/obligation-transfer";
import type {
  LicensePreview,
  Obligation,
  ObligationPayload,
  ObligationSettings,
  ObligationsQuery,
  ObligationsResponse,
  SettingKind,
  SimilarObligation,
} from "@/types/obligations";

export async function listObligations(
  baseUrl: string,
  query: ObligationsQuery,
) {
  const params = new URLSearchParams({
    active: "true",
    page: String(query.page),
    limit: String(query.limit),
    order_by: query.orderBy,
  });
  if (query.search.trim()) params.set("search", query.search.trim());
  const result = await fetchAuthenticated<ObligationsResponse>(
    baseUrl,
    `obligations?${params}`,
  );
  const total = result.paginationmeta?.resource_count;
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    (!Array.isArray(result.data) && !(result.data === null && total === 0))
  )
    throw new Error("Invalid obligation list response.");
  return { data: result.data ?? [], total };
}

export async function getObligation(baseUrl: string, id: string) {
  const result = await fetchAuthenticated<{ data: Obligation[] | null }>(
    baseUrl,
    `obligations/${encodeURIComponent(id)}`,
  );
  const obligation = result.data?.[0];
  if (!obligation) throw new Error("Obligation not found.");
  return obligation;
}

export async function saveObligation(
  baseUrl: string,
  id: string | undefined,
  payload: ObligationPayload,
) {
  await fetchAuthenticated(
    baseUrl,
    id ? `obligations/${encodeURIComponent(id)}` : "obligations",
    {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function deactivateObligation(baseUrl: string, id: string) {
  await fetchAuthenticatedResponse(
    baseUrl,
    `obligations/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function getObligationSettings(
  baseUrl: string,
): Promise<ObligationSettings> {
  const [types, categories, classifications] = await Promise.all([
    fetchAuthenticated<{ data: { type: string }[] | null }>(
      baseUrl,
      "obligations/types?active=true",
    ),
    fetchAuthenticated<{ data: { category: string }[] | null }>(
      baseUrl,
      "obligations/categories?active=true",
    ),
    fetchAuthenticated<{
      data: { classification: string; color: string }[] | null;
    }>(baseUrl, "obligations/classifications?active=true"),
  ]);
  if (
    (types.data !== null && !Array.isArray(types.data)) ||
    (categories.data !== null && !Array.isArray(categories.data)) ||
    (classifications.data !== null && !Array.isArray(classifications.data))
  )
    throw new Error("Invalid obligation settings response.");
  return {
    type: (types.data ?? []).map(({ type }) => ({ value: type, color: "" })),
    category: (categories.data ?? []).map(({ category }) => ({
      value: category,
      color: "",
    })),
    classification: (classifications.data ?? []).map(
      ({ classification, color }) => ({ value: classification, color }),
    ),
  };
}

const settingPaths: Record<SettingKind, string> = {
  type: "types",
  category: "categories",
  classification: "classifications",
};

export async function changeObligationSetting(
  baseUrl: string,
  method: "POST" | "DELETE",
  kind: SettingKind,
  value: string,
  color?: string,
) {
  const path = `obligations/${settingPaths[kind]}`;
  if (method === "DELETE") {
    await fetchAuthenticatedResponse(
      baseUrl,
      `${path}/${encodeURIComponent(value)}`,
      { method },
    );
    return;
  }
  await fetchAuthenticatedResponse(baseUrl, path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      [kind]: value.trim().toUpperCase(),
      ...(kind === "classification" ? { color } : {}),
    }),
  });
}

export async function getLicensePreviews(baseUrl: string) {
  const response = await fetchAuthenticated<{
    licenses: LicensePreview[] | null;
  }>(baseUrl, "licenses/preview?active=true");
  if (response.licenses !== null && !Array.isArray(response.licenses))
    throw new Error("Invalid license preview response.");
  return response.licenses ?? [];
}

export async function findSimilarObligations(
  baseUrl: string,
  text: string,
  signal: AbortSignal,
) {
  const response = await fetchAuthenticated<
    SimilarObligation[] | { data: SimilarObligation[] | null } | null
  >(baseUrl, "obligations/similarity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  const data =
    Array.isArray(response) || response === null ? response : response.data;
  if (
    data !== null &&
    (!Array.isArray(data) ||
      data.some(
        (item) =>
          !item ||
          typeof item.similarity !== "number" ||
          !Number.isFinite(item.similarity) ||
          item.similarity < 0 ||
          item.similarity > 1,
      ))
  )
    throw new Error("Invalid similarity response.");
  return data ?? [];
}

export type ObligationImportResult = {
  status: number;
  message?: string;
  data?: { id: string; topic: string };
};

export async function exportObligations(baseUrl: string) {
  const result = await fetchAuthenticated<TransferObligation[] | null>(
    baseUrl,
    "obligations/export",
  );
  if (result === null || (Array.isArray(result) && result.length === 0))
    return [];
  return validateObligations(result);
}

export async function importObligations(
  baseUrl: string,
  items: TransferObligation[],
  allowOverwrite: boolean,
) {
  const obligations = validateObligations(items).map((item) =>
    item.id && item.external_ref === undefined
      ? { ...item, external_ref: {} }
      : item,
  );
  if (!allowOverwrite && obligations.some((item) => item.id))
    throw new Error("Importing IDs requires confirmation.");
  const form = new FormData();
  form.append(
    "file",
    new Blob([JSON.stringify(obligations)], { type: "application/json" }),
    "obligations.json",
  );
  const result = await fetchAuthenticated<{ data: ObligationImportResult[] }>(
    baseUrl,
    "obligations/import",
    { method: "POST", body: form },
  );
  if (
    !Array.isArray(result.data) ||
    result.data.length !== obligations.length ||
    !result.data.every((item) => item && typeof item.status === "number")
  )
    throw new Error("Invalid import response.");
  return result.data;
}
