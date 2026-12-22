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
  id: string;
  timestamp: string;
  type: string;
  type_id: string;
  user: { display_name: string; user_name: string };
};

export type DashboardData = {
  licensesCount: number | null;
  obligationsCount: number | null;
  usersCount: number | null;
  monthlyLicenseChangesCount: number | null;
  riskLicenseFrequency: Array<{ risk: number; count: number }> | null;
  recentChanges: Array<{
    auditId: string;
    actor: string;
    type: string;
    entityId: string;
    timestamp: string;
  }>;
};
