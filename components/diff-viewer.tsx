// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useTranslations } from "next-intl";
import { LocalIcon } from "@/components/ui/local-icon";
import { createDiff, type DiffLine, type DiffValue } from "@/lib/diff-viewer";

export type FieldChange = {
  fieldName: string;
  fieldValueOld: DiffValue;
  fieldValueNew: DiffValue;
};

function DiffColumn({
  lines,
  label,
  side,
}: {
  lines: DiffLine[];
  label: string;
  side: "old" | "new";
}) {
  return (
    <section
      aria-label={label}
      className="min-w-0 border border-dashboard-border"
    >
      <h3 className="border-b border-dashboard-border bg-muted px-3 py-2 text-sm font-medium text-dashboard-input-text">
        {label}
      </h3>
      <div className="font-mono text-sm leading-6">
        {lines.map((line, index) => (
          <div
            key={index}
            className={`grid grid-cols-[3rem_minmax(0,1fr)] ${line.changed ? (side === "old" ? "bg-orange-50" : "bg-green-50") : "bg-white"}`}
          >
            <span
              aria-hidden="true"
              className="select-none border-r border-dashboard-divider px-2 text-right text-dashboard-muted"
            >
              {index + 1}
            </span>
            <span className="min-w-0 whitespace-pre-wrap break-words px-3">
              {line.parts.map((part, partIndex) => (
                <span
                  key={partIndex}
                  className={
                    part.changed
                      ? side === "old"
                        ? "bg-orange-200"
                        : "bg-green-200"
                      : undefined
                  }
                >
                  {part.value}
                </span>
              ))}
              {line.parts.length === 0 ? "\u00a0" : null}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DiffViewer({
  changes,
  oldLabel,
  newLabel,
}: {
  changes: FieldChange[];
  oldLabel?: string;
  newLabel?: string;
}) {
  const t = useTranslations("DiffViewer");

  return (
    <div className="divide-y divide-dashboard-divider border-y border-dashboard-divider">
      {changes.map((change, index) => {
        const diff = createDiff(change.fieldValueOld, change.fieldValueNew);
        return (
          <details
            key={`${change.fieldName}-${index}`}
            open
            className="group py-4"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-dashboard-title focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 break-words">{change.fieldName}</span>
              <LocalIcon
                name="chevron_down_24px.svg"
                size={18}
                className="shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="mt-3">
              <div
                className="mb-2 flex flex-wrap items-center gap-3 text-sm font-medium"
                aria-label={t("summary", {
                  added: diff.added,
                  removed: diff.removed,
                })}
              >
                <span className="text-green-800" aria-hidden="true">
                  +{diff.added}
                </span>
                <span className="text-orange-800" aria-hidden="true">
                  -{diff.removed}
                </span>
              </div>
              <div
                role="region"
                aria-label={t("comparison", { field: change.fieldName })}
                tabIndex={0}
                className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus"
              >
                <div className="grid grid-cols-2 items-start gap-4">
                  <DiffColumn
                    lines={diff.oldLines}
                    label={oldLabel ?? t("oldValue")}
                    side="old"
                  />
                  <DiffColumn
                    lines={diff.newLines}
                    label={newLabel ?? t("newValue")}
                    side="new"
                  />
                </div>
              </div>
            </div>
          </details>
        );
      })}
    </div>
  );
}
