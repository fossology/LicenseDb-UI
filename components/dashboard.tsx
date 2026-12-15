// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ChangelogDialog } from "@/components/changelog-dialog";
import { LocalIcon, type LocalIconName } from "@/components/ui/local-icon";
import { useRouter } from "@/i18n/navigation";
import { toRiskSegments } from "@/lib/dashboard-data";
import { formatTimestamp } from "@/lib/utils";
import type { DashboardData } from "@/types/dashboard";

export function Dashboard({ data }: { data: DashboardData | null }) {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [selectedType, setSelectedType] = useState("all");
  const [selectedAudit, setSelectedAudit] = useState<
    DashboardData["recentChanges"][number] | null
  >(null);

  if (!data) {
    return (
      <div className="min-h-svh p-5 text-dashboard-ink md:pl-5">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <div role="alert" className="mt-6">
          <p>{t("unavailable")}</p>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="mt-3 underline"
          >
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  const metrics = [
    {
      label: t("licenses"),
      value: data?.licensesCount,
      icon: "licenses_outline.svg",
      action: t("viewLicenses"),
      target: "licenses",
    },
    {
      label: t("obligations"),
      value: data?.obligationsCount,
      icon: "obligations_outline.svg",
      action: t("viewObligations"),
      target: "obligations",
    },
    {
      label: t("users"),
      value: data?.usersCount,
      icon: "clients_outline.svg",
      action: t("viewUsers"),
      target: "users",
    },
    {
      label: t("licenseChanges"),
      value: data?.monthlyLicenseChangesCount,
      icon: "file_edit_24px.svg",
    },
  ];
  const changeTypes = [
    ...new Set(
      data.recentChanges.flatMap((change) =>
        change.type ? [change.type] : [],
      ),
    ),
  ];
  const recentChanges = data.recentChanges.filter(
    (change) => selectedType === "all" || change.type === selectedType,
  );
  const licenseSegments = data.riskLicenseFrequency
    ? toRiskSegments(data.riskLicenseFrequency)
    : [];
  const riskTotal = licenseSegments.reduce(
    (sum, segment) => sum + segment.count,
    0,
  );

  return (
    <div className="min-h-svh text-dashboard-ink">
      <div className="px-8 pt-2">
        <header className="flex min-h-16 items-center justify-between gap-4 border-b">
          <h1 className="text-2xl font-semibold text-dashboard-heading">
            {t("title")}
          </h1>
        </header>
      </div>

      <div className="w-full p-8">
        <section
          aria-label={t("summary")}
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {metrics.map(({ label, value, icon, action, target }) => (
            <article
              key={label}
              className="flex min-h-36 flex-col justify-between rounded-md border border-dashboard-border bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xl font-semibold leading-none text-dashboard-value">
                    {value ?? "-"}
                  </p>
                  <p className="mt-1 text-base text-dashboard-label">{label}</p>
                </div>
                <span className="flex size-12 items-center justify-center rounded bg-ldb-hover text-white">
                  <LocalIcon
                    name={icon as LocalIconName}
                    size={22}
                    className="size-6 brightness-0 invert"
                  />
                </span>
              </div>
              {action && target ? (
                <Link
                  href={`#${target}`}
                  className="mt-3 flex items-center gap-1.5 border-t border-dashboard-divider pt-2.5 text-md font-medium text-ldb-light hover:text-ldb-hover-shade focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus"
                >
                  {action}
                  <LocalIcon name="arrow_right_24px.svg" size={14} />
                </Link>
              ) : null}
            </article>
          ))}
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(20rem,0.8fr)]">
          <article
            id="recent-changes"
            className="overflow-hidden rounded-md border border-dashboard-border bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashboard-divider px-4 py-3">
              <h2 className="text-lg font-semibold text-dashboard-title">
                {t("recentChanges")}
              </h2>
              <label className="relative">
                <span className="sr-only">{t("changeType")}</span>
                <select
                  value={selectedType}
                  onChange={(event) => setSelectedType(event.target.value)}
                  className="h-8 rounded border border-dashboard-input-border bg-white px-2 text-base text-dashboard-input-text outline-none focus:border-ldb-accent-strong focus:ring-2 focus:ring-ldb-accent-strong/15"
                >
                  <option value="all">{t("allTypes")}</option>
                  {changeTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {recentChanges.length ? (
              <ul className="divide-y divide-dashboard-divider px-4">
                {recentChanges.map((change, index) => (
                  <li
                    key={`${change.actor}-${change.timestamp}-${index}`}
                    className="py-2.5"
                  >
                    <button
                      type="button"
                      disabled={!change.auditId}
                      onClick={() => setSelectedAudit(change)}
                      className="flex w-full items-center gap-3 text-left enabled:hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-ldb-focus disabled:cursor-not-allowed"
                    >
                      <span className="flex size-6 shrink-0 items-center justify-center">
                        <LocalIcon name="history_24px.svg" size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-medium text-dashboard-row">
                          {change.actor ?? t("unknownUser")}
                        </p>
                        <p className="mt-0.5 text-base text-dashboard-muted">
                          {t("changedEntity", {
                            entity: change.type ?? t("item"),
                          })}
                        </p>
                      </div>
                      <time
                        className="text-right text-base leading-6 text-dashboard-muted"
                        dateTime={change.timestamp ?? undefined}
                      >
                        {formatTimestamp(change.timestamp, locale)} UTC
                      </time>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-base text-dashboard-label">
                {t("noRecentChanges")}
              </p>
            )}
          </article>

          <article
            id="license-distribution"
            className="rounded-md border border-dashboard-border bg-white p-4"
          >
            <h2 className="text-lg font-semibold text-dashboard-title">
              {data.riskLicenseFrequency
                ? t("licensesTotal", { count: riskTotal })
                : t("riskDistribution")}
            </h2>
            <div className="mx-auto mt-4 grid w-full max-w-md justify-items-center">
              <svg
                viewBox="0 0 42 42"
                className="aspect-square w-full -rotate-90"
                role="img"
                aria-label={
                  data.riskLicenseFrequency
                    ? t("licensesTotal", { count: riskTotal })
                    : t("riskDistribution")
                }
              >
                <circle
                  cx="21"
                  cy="21"
                  r="15.9155"
                  fill="none"
                  stroke="#b6a0a0"
                  strokeWidth="7"
                />
                {licenseSegments.map((segment, index) => {
                  const offset = licenseSegments
                    .slice(0, index)
                    .reduce(
                      (total, previous) => total + previous.percentage,
                      0,
                    );
                  return (
                    <circle
                      key={segment.risk}
                      cx="21"
                      cy="21"
                      r="15.9155"
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="7"
                      strokeDasharray={`${segment.percentage} ${100 - segment.percentage}`}
                      strokeDashoffset={-offset}
                    />
                  );
                })}
              </svg>
              {licenseSegments.length ? (
                <ul className="mt-3 w-full space-y-2">
                  {licenseSegments.map((segment) => (
                    <li
                      key={segment.risk}
                      className="flex items-center justify-between gap-3 text-base text-dashboard-risk"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-6 w-9 shrink-0 rounded-sm"
                          style={{ backgroundColor: segment.color }}
                        />
                        {t("riskLevel", { risk: segment.risk })}
                      </span>
                      <span className="shrink-0 text-dashboard-risk-value">
                        {segment.count} ({segment.percentage.toFixed(1)}%)
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-base text-dashboard-label">
                  {t("noLicenseDistribution")}
                </p>
              )}
            </div>
          </article>
        </section>
      </div>
      {selectedAudit?.auditId && (
        <ChangelogDialog
          audit={selectedAudit}
          onClose={() => setSelectedAudit(null)}
        />
      )}
    </div>
  );
}
