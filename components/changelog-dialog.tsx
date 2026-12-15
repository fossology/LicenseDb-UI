// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { LocalIcon } from "@/components/ui/local-icon";
import { ApiError, fetchJson } from "@/lib/api";
import type { AuditChange } from "@/lib/audit-changes";
import type { DashboardData } from "@/types/dashboard";

export function ChangelogDialog({
  audit,
  onClose,
}: {
  audit: DashboardData["recentChanges"][number];
  onClose: () => void;
}) {
  const t = useTranslations("Dashboard");
  const dialog = useRef<HTMLDialogElement>(null);
  const { data: session, status } = useSession();
  const changes = useQuery({
    queryKey: ["audit-changes", session?.user?.id, audit.auditId],
    queryFn: ({ signal }) =>
      fetchJson<{ data: AuditChange[] }>(
        `/api/audits/${encodeURIComponent(audit.auditId!)}/changes`,
        { signal, cache: "no-store" },
      ),
    enabled: Boolean(session?.user?.id && audit.auditId),
    staleTime: 0,
    gcTime: 0,
    retry: (count, error) =>
      !(error instanceof ApiError && error.status < 500) && count < 1,
  });

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="changelog-title"
      className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-5xl overflow-hidden rounded-sm bg-white p-0 text-dashboard-ink shadow-2xl backdrop:bg-black/65"
    >
      <header className="flex items-center justify-between gap-4 border-b px-5 py-4">
        <h2 id="changelog-title" className="text-sm font-semibold">
          {t("changeLogTitle", {
            type: audit.type ?? t("item"),
            entity: audit.entityLabel ?? t("item"),
          })}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeChangeLog")}
          className="shrink-0 p-1 focus-visible:outline-2 focus-visible:outline-ldb-focus"
        >
          <LocalIcon name="close_24px.svg" size={20} />
        </button>
      </header>
      <div className="max-h-[calc(100svh-8rem)] overflow-y-auto p-5">
        {changes.isError ||
        status === "unauthenticated" ||
        (status === "authenticated" && !session?.user?.id) ? (
          <div role="alert">
            <p>{t("changesUnavailable")}</p>
            {changes.isError && (
              <button
                type="button"
                className="mt-2 underline"
                onClick={() => changes.refetch()}
              >
                {t("retry")}
              </button>
            )}
          </div>
        ) : changes.isPending ? (
          <p role="status">{t("loadingChanges")}</p>
        ) : changes.data.data.length ? (
          <div className="divide-y">
            {changes.data.data.map((change) => (
              <details key={change.id} open className="group py-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  {change.field}
                </summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      label: t("oldValue"),
                      value: change.oldValue,
                      color: "bg-[#fff4df]",
                    },
                    {
                      label: t("updatedValue"),
                      value: change.updatedValue,
                      color: "bg-[#edf8ed]",
                    },
                  ].map(({ label, value, color }) => (
                    <div
                      key={label}
                      className={`min-w-0 border p-3 text-xs ${color}`}
                    >
                      <p className="mb-2 font-semibold">{label}</p>
                      <pre className="whitespace-pre-wrap break-words font-sans">
                        {value ?? ""}
                      </pre>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p>{t("noChanges")}</p>
        )}
      </div>
    </dialog>
  );
}
