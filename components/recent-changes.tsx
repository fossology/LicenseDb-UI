// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChangelogDialog } from "@/components/changelog-dialog";
import { LocalIcon } from "@/components/ui/local-icon";
import { getAuditPage } from "@/lib/audits-client";
import { AUDIT_PAGE_SIZE } from "@/lib/dashboard-data";
import { formatTimestamp } from "@/lib/utils";
import type { DashboardData } from "@/types/dashboard";

type Changes = DashboardData["recentChanges"];

export function RecentChanges({
  initialChanges,
  backendUrl,
}: {
  initialChanges: Changes;
  backendUrl: string;
}) {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const [changes, setChanges] = useState(initialChanges);
  const [selectedType, setSelectedType] = useState("all");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(
    initialChanges.length === AUDIT_PAGE_SIZE,
  );
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedChange, setSelectedChange] = useState<Changes[number] | null>(
    null,
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function loadMore() {
    if (inFlight.current || !hasMore) return;
    inFlight.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const result = await getAuditPage(
        backendUrl,
        page + 1,
        controller.signal,
        selectedType === "all" ? undefined : selectedType,
      );
      if (controller.signal.aborted) return;
      setChanges((previous) => [...previous, ...result]);
      setPage((previous) => previous + 1);
      setHasMore(result.length === AUDIT_PAGE_SIZE);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (abortRef.current === controller) inFlight.current = false;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function changeType(type: string) {
    abortRef.current?.abort();
    inFlight.current = false;
    setSelectedType(type);
    // The observer below loads page 1 of the new type once the list is empty.
    setChanges([]);
    setPage(0);
    setHasMore(true);
    setLoading(false);
    setFailed(false);
  }

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasMore || loading || failed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore();
        }
      },
      { root, rootMargin: "100px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  });

  const changeTypes = [
    "USER",
    "LICENSE",
    "OBLIGATION",
    "TYPE",
    "CLASSIFICATION",
  ];

  return (
    <article
      id="recent-changes"
      className="flex h-[32rem] min-h-0 flex-col overflow-hidden rounded-md border border-dashboard-border bg-white xl:h-0 xl:min-h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashboard-divider px-4 py-3">
        <h2 className="text-lg font-semibold text-dashboard-title">
          {t("recentChanges")}
        </h2>
        <label className="relative">
          <span className="sr-only">{t("changeType")}</span>
          <select
            value={selectedType}
            onChange={(event) => changeType(event.target.value)}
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
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        tabIndex={0}
        aria-label={t("recentChanges")}
        aria-busy={loading}
      >
        {changes.length ? (
          <ul className="divide-y divide-dashboard-divider px-4">
            {changes.map((change) => (
              <li key={change.auditId}>
                <button
                  type="button"
                  onClick={() => setSelectedChange(change)}
                  className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center">
                    <LocalIcon name="history_24px.svg" size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-medium text-dashboard-row">
                      {change.actor}
                    </p>
                    <p className="mt-0.5 break-words text-base text-dashboard-muted">
                      {t("changedEntityWithId", {
                        entity: change.type.toLocaleLowerCase(),
                        id: change.entityId,
                      })}
                    </p>
                  </div>
                  <time
                    className="text-right text-base leading-6 text-dashboard-muted"
                    dateTime={change.timestamp}
                  >
                    {formatTimestamp(change.timestamp, locale)} UTC
                  </time>
                </button>
              </li>
            ))}
          </ul>
        ) : !hasMore ? (
          <p className="px-4 py-6 text-base text-dashboard-label">
            {t("noRecentChanges")}
          </p>
        ) : null}
        {loading && (
          <p role="status" className="px-4 py-3 text-base text-dashboard-label">
            {t("loading")}
          </p>
        )}
        {failed && (
          <div
            role="alert"
            className="px-4 py-3 text-base text-dashboard-label"
          >
            {t("auditLoadError")}{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void loadMore()}
            >
              {t("retry")}
            </button>
          </div>
        )}
        {hasMore && <div ref={sentinelRef} aria-hidden="true" />}
      </div>
      {selectedChange && (
        <ChangelogDialog
          key={selectedChange.auditId}
          change={selectedChange}
          backendUrl={backendUrl}
          onClose={() => setSelectedChange(null)}
        />
      )}
    </article>
  );
}
