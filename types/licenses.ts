// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

export type BackendLicense = {
  id: string;
  spdx_id?: string | null;
  shortname?: string | null;
  fullname?: string | null;
  text?: string | null;
  url?: string | null;
  notes?: string | null;
  source?: string | null;
  risk?: number | null;
  copyleft?: boolean | null;
  OSIapproved?: boolean | null;
  text_updatable?: boolean | null;
  active?: boolean | null;
};

export type License = {
  id: string;
  spdxId: string;
  shortName: string;
  fullName: string;
  text: string;
  url: string;
  notes: string;
  source: string;
  risk: number | null;
  copyleft: boolean;
  osiApproved: boolean;
  textUpdatable: boolean;
  active: boolean;
};

export type LicensePayload = {
  spdx_id: string;
  shortname: string;
  fullname: string;
  text: string;
  risk: number;
  url: string;
  notes: string;
  OSIapproved: boolean;
  copyleft: boolean;
  active: boolean;
};

export type SimilarLicense = {
  id: string;
  shortname: string | null;
  similarity: number;
};
