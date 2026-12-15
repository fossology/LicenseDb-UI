// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export type BackendDashboard = {
  licenses_count?: number | null;
  obligations_count?: number | null;
  users_count?: number | null;
  monthly_license_changes_count?: number | null;
  risk_license_frequency?: Array<{ risk: number; count: number | null }> | null;
};

export type BackendAudit = {
  id?: string | null;
  entity?: Record<string, unknown> | null;
  timestamp?: string | null;
  type?: string | null;
  user?: { display_name?: string | null; user_name?: string | null } | null;
};

export type DashboardData = {
  licensesCount: number | null;
  obligationsCount: number | null;
  usersCount: number | null;
  monthlyLicenseChangesCount: number | null;
  riskLicenseFrequency: Array<{ risk: number; count: number }> | null;
  recentChanges: Array<{
    auditId: string | null;
    entityLabel: string | null;
    actor: string | null;
    type: string | null;
    timestamp: string | null;
  }>;
};
