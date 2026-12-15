// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type {
  BackendAudit,
  BackendDashboard,
  DashboardData,
} from "@/types/dashboard";

export function toRiskSegments(
  risks: NonNullable<DashboardData["riskLicenseFrequency"]>,
) {
  const colors: Record<number, string> = {
    0: "#a8a2a5",
    1: "#19a8a8",
    2: "#43954d",
    3: "#c5a120",
    4: "#db8a34",
    5: "#d76078",
  };
  const total = risks.reduce((sum, entry) => sum + entry.count, 0);
  return risks.map((entry) => ({
    ...entry,
    color: colors[entry.risk] ?? "#7b1a89",
    percentage: total ? (entry.count / total) * 100 : 0,
  }));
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

  const recentChanges = audits.map((audit) => {
    const user = audit?.user;
    const entity = audit?.entity;
    const entityLabel =
      entity && typeof entity === "object"
        ? ([
            "shortname",
            "topic",
            "classification",
            "type",
            "display_name",
            "user_name",
            "name",
          ]
            .map((key) => entity[key])
            .find(
              (value): value is string =>
                typeof value === "string" && Boolean(value.trim()),
            ) ?? null)
        : null;
    return {
      auditId:
        typeof audit?.id === "string" && audit.id.trim() ? audit.id : null,
      entityLabel,
      actor:
        typeof user?.display_name === "string" && user.display_name.trim()
          ? user.display_name
          : typeof user?.user_name === "string" && user.user_name.trim()
            ? user.user_name
            : null,
      type: typeof audit?.type === "string" ? audit.type : null,
      timestamp: typeof audit?.timestamp === "string" ? audit.timestamp : null,
    };
  });

  return {
    licensesCount,
    obligationsCount,
    usersCount,
    monthlyLicenseChangesCount,
    riskLicenseFrequency: completeRisks,
    recentChanges,
  };
}
