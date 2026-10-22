// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import {
  FileText,
  MessageSquareMore,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toRiskSegments } from "@/lib/dashboard-data";
import { formatTimestamp } from "@/lib/utils";
import type { DashboardData } from "@/types/dashboard";

export function Dashboard({ data }: { data: DashboardData | null }) {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [selectedType, setSelectedType] = useState("all");

  if (!data) {
    return (
      <div className="min-h-svh bg-[#f7f7f8] p-8 pl-16 text-[#26212a] md:pl-8">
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
      icon: FileText,
    },
    {
      label: t("obligations"),
      value: data?.obligationsCount,
      icon: ShieldCheck,
    },
    {
      label: t("users"),
      value: data?.usersCount,
      icon: UsersRound,
    },
    {
      label: t("licenseChanges"),
      value: data?.monthlyLicenseChangesCount,
      icon: MessageSquareMore,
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
    <div className="min-h-svh bg-[#f7f7f8] text-[#26212a]">
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-[#e5e1e6] bg-white py-3 pr-5 pl-16 md:px-8">
        <h1 className="text-xl font-semibold text-[#221b25]">{t("title")}</h1>
      </header>

      <div className="mx-auto w-full max-w-7xl p-5 sm:p-8">
        <section
          aria-label={t("summary")}
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {metrics.map(({ label, value, icon: Icon }) => (
            <article
              key={label}
              className="min-h-28 rounded-md border border-[#e2dde3] bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold leading-none text-[#211a24]">
                    {value ?? "-"}
                  </p>
                  <p className="mt-1 text-xs text-[#756b78]">{label}</p>
                </div>
                <span className="flex size-8 items-center justify-center rounded bg-[#7b1a89] text-white">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
              </div>
            </article>
          ))}
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(20rem,0.8fr)]">
          <article className="overflow-hidden rounded-md border border-[#e2dde3] bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eeeaf0] px-4 py-3">
              <h2 className="text-sm font-semibold text-[#29232c]">
                {t("recentChanges")}
              </h2>
              <label className="relative">
                <span className="sr-only">{t("changeType")}</span>
                <select
                  value={selectedType}
                  onChange={(event) => setSelectedType(event.target.value)}
                  className="h-7 rounded border border-[#d8d2da] bg-white px-2 text-xs text-[#5e5661] outline-none focus:border-[#7b1a89] focus:ring-2 focus:ring-[#7b1a89]/15"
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
            <p className="px-4 pt-3 text-xs text-[#756b78]">
              {t("recentChangesScope")}
            </p>
            {recentChanges.length ? (
              <ul className="divide-y divide-[#eeeaf0] px-4">
                {recentChanges.map((change, index) => (
                  <li
                    key={`${change.actor}-${change.timestamp}-${index}`}
                    className="flex items-center gap-3 py-2.5"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#f5e8f7] text-[#7b1a89]">
                      <MessageSquareMore
                        aria-hidden="true"
                        className="size-3"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[#312a34]">
                        {change.actor ?? t("unknownUser")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#8b828d]">
                        {t("changedEntity", {
                          entity: change.type ?? t("item"),
                        })}
                      </p>
                    </div>
                    <time
                      className="text-right text-[10px] leading-4 text-[#8b828d]"
                      dateTime={change.timestamp ?? undefined}
                    >
                      {formatTimestamp(change.timestamp, locale)} UTC
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-sm text-[#756b78]">
                {t("noRecentChanges")}
              </p>
            )}
          </article>

          <article className="rounded-md border border-[#e2dde3] bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-[#29232c]">
              {data.riskLicenseFrequency
                ? t("licensesTotal", { count: riskTotal })
                : t("riskDistribution")}
            </h2>
            <div className="mx-auto mt-4 grid max-w-xs justify-items-center">
              <svg
                viewBox="0 0 42 42"
                className="size-44 -rotate-90"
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
                  stroke="#f0eef1"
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
                      className="flex items-center justify-between gap-3 text-[11px] text-[#6b626e]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: segment.color }}
                        />
                        {t("riskLevel", { risk: segment.risk })}
                      </span>
                      <span className="shrink-0 text-[#514855]">
                        {segment.count} ({segment.percentage.toFixed(1)}%)
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-[#756b78]">
                  {t("noLicenseDistribution")}
                </p>
              )}
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
