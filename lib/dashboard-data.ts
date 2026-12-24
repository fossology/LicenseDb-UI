// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type {
  BackendAudit,
  BackendDashboard,
  DashboardData,
} from "@/types/dashboard";

export const AUDIT_PAGE_SIZE = 8;

export function toRiskSegments(
  risks: NonNullable<DashboardData["riskLicenseFrequency"]>,
) {
  const colors: Record<number, string> = {
    0: "var(--color-license-risk-white)",
    1: "var(--color-license-risk-blue)",
    2: "var(--color-license-risk-green)",
    3: "var(--color-license-risk-yellow)",
    4: "var(--color-license-risk-orange)",
    5: "var(--color-license-risk-red)",
  };
  const total = risks.reduce((sum, entry) => sum + entry.count, 0);
  return risks.map((entry) => ({
    ...entry,
    color: colors[entry.risk] ?? "var(--color-ldb-light)",
    percentage: total ? (entry.count / total) * 100 : 0,
  }));
}

export function toRecentChanges(
  audits: BackendAudit[],
): DashboardData["recentChanges"] {
  return audits.map((audit) => {
    const user = audit.user;
    return {
      auditId: audit.id,
      actor: user.display_name.trim() ? user.display_name : user.user_name,
      type: audit.type,
      entityId: audit.type_id,
      timestamp: audit.timestamp,
    };
  });
}

export function toDashboardData(
  dashboard: BackendDashboard | null | undefined,
  audits: BackendAudit[] | null | undefined,
): DashboardData {
  if (!dashboard || typeof dashboard !== "object" || !Array.isArray(audits)) {
    throw new Error("Invalid dashboard response");
  }

  function count(value: number | null | undefined): number | null {
    if (value == null) return null;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new Error("Invalid dashboard count");
    }
    return value;
  }

  const [
    licensesCount,
    obligationsCount,
    usersCount,
    monthlyLicenseChangesCount,
  ] = [
    dashboard.licenses_count,
    dashboard.obligations_count,
    dashboard.users_count,
    dashboard.monthly_license_changes_count,
  ].map(count);

  const risks = dashboard.risk_license_frequency;
  if (risks != null && !Array.isArray(risks)) {
    throw new Error("Invalid dashboard risk distribution");
  }
  const riskLicenseFrequency = risks?.map((entry) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.risk !== "number" ||
      !Number.isFinite(entry.risk)
    ) {
      throw new Error("Invalid dashboard risk distribution");
    }
    return { risk: entry.risk, count: count(entry.count) };
  });
  const completeRisks = riskLicenseFrequency?.every(
    (entry) => entry.count !== null,
  )
    ? riskLicenseFrequency.map((entry) => ({
        risk: entry.risk,
        count: entry.count!,
      }))
    : null;

  const recentChanges = toRecentChanges(audits);

  return {
    licensesCount,
    obligationsCount,
    usersCount,
    monthlyLicenseChangesCount,
    riskLicenseFrequency: completeRisks,
    recentChanges,
  };
}
