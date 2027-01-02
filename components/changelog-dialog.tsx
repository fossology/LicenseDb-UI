// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DiffViewer } from "@/components/diff-viewer";
import { LocalIcon } from "@/components/ui/local-icon";
import { getAuditChanges, type AuditChange } from "@/lib/audits-client";
import type { DashboardData } from "@/types/dashboard";

export function ChangelogDialog({
  change,
  backendUrl,
  onClose,
}: {
  change: DashboardData["recentChanges"][number];
  backendUrl: string;
  onClose: () => void;
}) {
  const t = useTranslations("Dashboard");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<
    | { status: "loading" }
    | { status: "error" }
    | { status: "success"; changes: AuditChange[] }
  >({ status: "loading" });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadChanges() {
      try {
        const changes = await getAuditChanges(
          backendUrl,
          change.auditId,
          controller.signal,
        );
        if (!controller.signal.aborted)
          setResult({ status: "success", changes });
      } catch {
        if (!controller.signal.aborted) setResult({ status: "error" });
      }
    }
    void loadChanges();
    return () => controller.abort();
  }, [backendUrl, change.auditId, attempt]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          dialogRef.current?.close();
        }
      }}
      aria-labelledby="changelog-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-6xl overflow-y-auto rounded-sm bg-white p-5 text-dashboard-ink shadow-xl backdrop:bg-black/75 sm:p-8"
    >
      <header className="mb-4 flex items-start justify-between gap-4">
        <h2
          id="changelog-title"
          className="min-w-0 break-words text-lg font-semibold text-dashboard-heading"
        >
          {t("changelogTitle", { type: change.type, id: change.entityId })}
        </h2>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label={t("closeChangelog")}
          title={t("closeChangelog")}
          className="flex size-9 shrink-0 items-center justify-center rounded-sm text-ldb-accent hover:bg-muted focus-visible:outline-2 focus-visible:outline-ldb-focus"
        >
          <LocalIcon name="close_24px.svg" size={18} />
        </button>
      </header>
      {result.status === "loading" ? (
        <p role="status" className="py-4 text-dashboard-label">
          {t("loading")}
        </p>
      ) : result.status === "error" ? (
        <div role="alert" className="py-4 text-dashboard-label">
          <p>{t("changelogLoadError")}</p>
          <button
            type="button"
            className="mt-3 text-ldb-accent underline"
            onClick={() => {
              setResult({ status: "loading" });
              setAttempt((previous) => previous + 1);
            }}
          >
            {t("retry")}
          </button>
        </div>
      ) : result.changes.length ? (
        <DiffViewer changes={result.changes} />
      ) : (
        <p className="py-4 text-dashboard-label">{t("noChangelog")}</p>
      )}
    </dialog>
  );
}
