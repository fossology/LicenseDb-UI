// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { LocalIcon } from "@/components/ui/local-icon";
import { SimilarityScore } from "@/components/ui/similarity-score";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { findSimilarObligations } from "@/lib/obligations-client";

const MIN_TEXT_LENGTH = 40;

export function ObligationSimilarity({
  text,
  excludeId,
}: {
  text: string;
  excludeId?: string;
}) {
  const t = useTranslations("ObligationForm");
  const baseUrl = useObligationApiUrl();
  const debouncedText = useDebouncedValue(text, 500);
  const settled = text === debouncedText;
  const enoughText = text.trim().length >= MIN_TEXT_LENGTH;
  const query = useQuery({
    queryKey: ["obligation-similarity", debouncedText],
    queryFn: ({ signal }) =>
      findSimilarObligations(baseUrl, debouncedText, signal),
    enabled: settled && enoughText,
  });
  const matches = settled
    ? (query.data?.filter((match) => match.id !== excludeId) ?? [])
    : [];
  if (!enoughText)
    return (
      <p className="text-sm text-dashboard-input-text">
        {t("similarityPrompt", { min: MIN_TEXT_LENGTH })}
      </p>
    );
  if (!settled || query.isFetching)
    return (
      <p role="status" className="text-sm text-dashboard-input-text">
        {t("similarityChecking")}
      </p>
    );
  if (query.isError)
    return (
      <p role="alert" className="text-sm text-license-error">
        {t("similarityError")}
      </p>
    );
  if (!query.isSuccess) return null;
  if (!matches.length)
    return (
      <p
        role="status"
        className="flex items-center gap-2 rounded-sm bg-license-warning-soft px-3 py-2 text-sm text-license-ink-warning"
      >
        <LocalIcon name="alert_warning_fill.svg" />
        {t("noSimilar")}
      </p>
    );
  return (
    <section className="grid gap-2 text-sm">
      <h2 className="font-medium">{t("similarFound")}</h2>
      <ul className="grid gap-2">
        {matches.map((match) => {
          const score = Math.round(match.similarity * 100);
          const strong = score >= 85;
          return (
            <li
              key={match.id}
              className={`flex items-center justify-between gap-3 rounded-sm border bg-white px-4 py-3 ${strong ? "border-license-ink-green" : "border-license-risk-orange"}`}
            >
              <div className="min-w-0">
                <p className="break-words text-dashboard-ink">
                  <span className="font-semibold">
                    {match.topic || t("untitled")}
                  </span>
                  {match.text && (
                    <span className="text-dashboard-input-text">
                      {" "}
                      - {match.text}
                    </span>
                  )}
                </p>
                <span
                  className={`mt-1 inline-block rounded-sm px-1 py-0.5 text-sm font-medium ${strong ? "bg-license-risk-green text-white" : "bg-license-risk-yellow text-license-ink-warning"}`}
                >
                  {strong ? t("strongMatch") : t("partialMatch")}
                </span>
              </div>
              <SimilarityScore score={score} strong={strong} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
