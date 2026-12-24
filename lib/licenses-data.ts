// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import type { BackendLicense, License } from "@/types/licenses";

export function toLicense(value: BackendLicense): License {
  if (!value.id || typeof value.id !== "string")
    throw new Error("License response is missing an ID.");
  if (
    [
      value.spdx_id,
      value.shortname,
      value.fullname,
      value.text,
      value.url,
      value.notes,
      value.source,
      value.add_date,
    ].some((field) => field != null && typeof field !== "string") ||
    [
      value.copyleft,
      value.OSIapproved,
      value.text_updatable,
      value.active,
    ].some((field) => field != null && typeof field !== "boolean") ||
    (value.risk != null &&
      (!Number.isInteger(value.risk) || value.risk < 0 || value.risk > 5)) ||
    (value.obligation_ids != null &&
      (!Array.isArray(value.obligation_ids) ||
        !value.obligation_ids.every((id) => typeof id === "string"))) ||
    (value.external_ref != null &&
      (typeof value.external_ref !== "object" ||
        Array.isArray(value.external_ref) ||
        !Object.values(value.external_ref).every(
          (field) =>
            field === null ||
            typeof field === "string" ||
            typeof field === "boolean" ||
            (typeof field === "number" && Number.isFinite(field)),
        ))) ||
    (value.created_by != null &&
      (typeof value.created_by !== "object" ||
        Array.isArray(value.created_by) ||
        [
          value.created_by.id,
          value.created_by.user_name,
          value.created_by.display_name,
        ].some((field) => field != null && typeof field !== "string")))
  )
    throw new Error("Invalid license response.");
  const creatorName =
    value.created_by?.display_name || value.created_by?.user_name;
  const creatorId = value.created_by?.id;
  return {
    id: value.id,
    spdxId: value.spdx_id ?? "",
    shortName: value.shortname ?? "",
    fullName: value.fullname ?? "",
    text: value.text ?? "",
    url: value.url ?? "",
    notes: value.notes ?? "",
    source: value.source ?? "",
    risk: value.risk ?? null,
    copyleft: value.copyleft ?? false,
    osiApproved: value.OSIapproved ?? false,
    textUpdatable: value.text_updatable ?? false,
    active: value.active ?? true,
    obligationIds: value.obligation_ids ?? [],
    externalRef: value.external_ref ?? {},
    createdBy:
      creatorName && creatorId && creatorName !== creatorId
        ? `${creatorName} (${creatorId})`
        : creatorName || creatorId || null,
    addDate: value.add_date ?? null,
  };
}
