// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ObligationClassification } from "@/components/obligation-classification";
import { Button } from "@/components/ui/button";
import { DataTable, features } from "@/components/ui/data-table";
import { LocalIcon } from "@/components/ui/local-icon";
import { Link } from "@/i18n/navigation";
import type { Obligation, Setting } from "@/types/obligations";

export function ObligationsTable({
  obligations,
  classifications,
  emptyMessage,
  onDelete,
  deleting,
}: {
  obligations: Obligation[];
  classifications: Setting[];
  emptyMessage: string;
  onDelete: (obligation: Obligation) => void;
  deleting: boolean;
}) {
  const t = useTranslations("ObligationsPage");
  const columns = useMemo<ColumnDef<typeof features, Obligation>[]>(
    () => [
      {
        accessorKey: "topic",
        header: t("obligation"),
        cell: ({ row }) => (
          <Link
            href={`/obligations/${encodeURIComponent(row.original.id)}`}
            className="hover:text-ldb-light hover:underline"
          >
            {row.original.topic}
          </Link>
        ),
      },
      { accessorKey: "type", header: t("type") },
      {
        accessorKey: "text",
        header: t("fullText"),
        cell: ({ row }) => (
          <div className="truncate" title={row.original.text}>
            {row.original.text}
          </div>
        ),
      },
      {
        accessorKey: "classification",
        header: t("classification"),
        cell: ({ row }) => (
          <ObligationClassification
            value={row.original.classification}
            settings={classifications}
          />
        ),
      },
      {
        id: "actions",
        header: t("actions"),
        cell: ({ row }) => (
          <div className="flex items-center gap-1 text-ldb-light">
            <Button
              render={
                <Link
                  href={`/obligations/${encodeURIComponent(row.original.id)}/edit`}
                />
              }
              nativeButton={false}
              variant="ghost"
              size="icon"
              className="size-10"
              aria-label={t("editObligation")}
              title={t("editObligation")}
            >
              <LocalIcon name="edit_24px.svg" size={24} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={deleting}
              onClick={() => onDelete(row.original)}
              aria-label={t("deleteObligation")}
              title={t("deleteObligation")}
              className="size-10 hover:bg-license-error-soft hover:text-license-error"
            >
              <LocalIcon name="delete_24px.svg" size={24} />
            </Button>
          </div>
        ),
      },
    ],
    [t, classifications, deleting, onDelete],
  );
  return (
    <DataTable
      data={obligations}
      columns={columns}
      getRowId={(obligation) => obligation.id}
      emptyMessage={emptyMessage}
      tableClassName="min-w-license-table"
    />
  );
}
