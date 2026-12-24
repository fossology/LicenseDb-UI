// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export type Obligation = {
  id: string;
  topic: string;
  type: string;
  text: string;
  classification: string;
  category: string;
  comment: string | null;
  active: boolean;
  text_updatable: boolean;
  license_ids: string[];
  external_ref?: {
    obligation_explanation?: string;
    obligation_suffix?: string;
  };
};

export type ObligationPayload = Omit<Obligation, "id">;

export type ObligationsResponse = {
  data: Obligation[] | null;
  paginationmeta: {
    page: number;
    limit: number;
    resource_count: number;
    total_pages: number;
  };
};

export type ObligationsQuery = {
  page: number;
  limit: number;
  search: string;
  orderBy: "asc" | "desc";
};

export type SettingKind = "type" | "category" | "classification";
export type Setting = { value: string; color: string };
export type ObligationSettings = Record<SettingKind, Setting[]>;
export type SimilarObligation = {
  id: string;
  topic: string;
  text: string;
  similarity: number;
};
export type LicensePreview = { id: string; shortname: string };
