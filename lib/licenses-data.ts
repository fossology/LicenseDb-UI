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
    ].some((field) => field != null && typeof field !== "string") ||
    [
      value.copyleft,
      value.OSIapproved,
      value.text_updatable,
      value.active,
    ].some((field) => field != null && typeof field !== "boolean") ||
    (value.risk != null &&
      (!Number.isInteger(value.risk) || value.risk < 0 || value.risk > 5))
  )
    throw new Error("Invalid license response.");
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
  };
}
