// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getSimilarLicenses } from "@/lib/licenses-client";

export function SimilarLicenses({
  text,
  currentId,
  onCompare,
  disabled = false,
}: {
  text: string;
  currentId?: string;
  onCompare: (id: string, button: HTMLButtonElement) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("LicenseForm");
  const baseUrl = useLicenseApiUrl();
  const searchText = useDebouncedValue(text, 500);
  const query = useQuery({
    queryKey: ["license-similarity", searchText],
    queryFn: ({ signal }) => getSimilarLicenses(baseUrl, searchText, signal),
    enabled: searchText === text && searchText.trim().length >= 80,
  });
  const matches =
    (searchText === text ? query.data : [])
      ?.map((license) => ({
        license,
        score: Math.round(license.similarity * 100),
      }))
      .filter(({ license, score }) => license.id !== currentId && score >= 70)
      .sort((first, second) => second.score - first.score)
      .slice(0, 2) ?? [];
  const hasError = searchText === text && query.isError;
  const status =
    text.trim().length < 80
      ? t("similarityPrompt", { min: 80 })
      : searchText !== text || query.isFetching
        ? t("similarityChecking")
        : hasError
          ? t("similarityError")
          : query.isSuccess && !matches.length
            ? t("noSimilarLicenses")
            : null;

  return (
    <aside className="grid min-w-0 grid-cols-1 content-start gap-1.5 text-sm text-license-ink-green">
      <span className="font-semibold text-ldb-dark">
        {t("similarLicenses")}
      </span>
      {matches.map(({ license, score }) => {
        const displayName = license.shortname
          ? `${license.shortname} (${license.id})`
          : license.id;
        return (
          <button
            type="button"
            key={license.id}
            disabled={disabled}
            onClick={(event) => onCompare(license.id, event.currentTarget)}
            className={`grid min-w-0 grid-cols-1 gap-1 rounded-sm border px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-ldb-focus disabled:cursor-not-allowed ${score >= 85 ? "border-license-risk-green bg-license-success-soft" : "border-license-risk-orange bg-license-warning-soft"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium" title={displayName}>
                  {displayName}
                </p>
              </div>
              <span className="relative grid size-12 shrink-0 place-items-center text-xs text-dashboard-ink">
                <svg
                  viewBox="0 0 36 36"
                  className="absolute inset-0 size-full -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke="var(--color-dashboard-border)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke={
                      score >= 85
                        ? "var(--color-license-risk-green)"
                        : "var(--color-license-risk-orange)"
                    }
                    strokeWidth="5"
                    strokeDasharray={`${score} ${100 - score}`}
                  />
                </svg>
                <span>{score}%</span>
              </span>
            </div>
            <span
              className={`w-fit rounded-sm px-1 py-0.5 text-sm font-semibold ${score >= 85 ? "bg-license-risk-green text-white" : "bg-license-risk-yellow text-license-ink-warning"}`}
            >
              {score >= 85 ? t("strongMatch") : t("partialMatch")}
            </span>
          </button>
        );
      })}
      {status ? (
        <p
          role="status"
          className={
            hasError ? "text-license-error" : "text-dashboard-input-text"
          }
        >
          {status}
        </p>
      ) : null}
    </aside>
  );
}
