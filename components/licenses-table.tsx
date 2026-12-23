// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { DataTable, features } from "@/components/ui/data-table";
import { LocalIcon } from "@/components/ui/local-icon";
import { Link } from "@/i18n/navigation";
import type { License } from "@/types/licenses";

export function LicensesTable({
  licenses,
  emptyMessage,
  onDelete,
  deleting,
}: {
  licenses: License[];
  emptyMessage: string;
  onDelete: (license: License) => void;
  deleting: boolean;
}) {
  const t = useTranslations("LicensesPage");
  const columns = useMemo<ColumnDef<typeof features, License>[]>(() => {
    const riskOptions = [
      {
        value: 5,
        label: t("riskRed"),
        className: "bg-license-risk-red text-white",
      },
      {
        value: 2,
        label: t("riskGreen"),
        className: "bg-license-risk-green text-white",
      },
      {
        value: 1,
        label: t("riskBlue"),
        className: "bg-license-risk-blue text-ldb-dark",
      },
      {
        value: 0,
        label: t("riskWhite"),
        className:
          "border border-dashboard-border bg-license-risk-white text-ldb-dark",
      },
      {
        value: 4,
        label: t("riskOrange"),
        className: "bg-license-risk-orange text-ldb-dark",
      },
      {
        value: 3,
        label: t("riskYellow"),
        className: "bg-license-risk-yellow text-license-ink-warning",
      },
    ];
    return [
      {
        accessorKey: "spdxId",
        header: t("spdxExpression"),
        cell: ({ row }) => (
          <Link
            href={`/licenses/${row.original.id}`}
            className="block truncate font-semibold text-ldb-light hover:underline"
            title={row.original.spdxId}
          >
            {row.original.spdxId || "-"}
          </Link>
        ),
      },
      {
        accessorKey: "shortName",
        header: t("shortName"),
        cell: ({ row }) => (
          <div className="truncate" title={row.original.shortName}>
            {row.original.shortName || "-"}
          </div>
        ),
      },
      {
        accessorKey: "fullName",
        header: t("fullName"),
        cell: ({ row }) => (
          <div className="truncate" title={row.original.fullName}>
            {row.original.fullName || "-"}
          </div>
        ),
      },
      {
        accessorKey: "text",
        header: t("text"),
        cell: ({ row }) => (
          <div className="truncate" title={row.original.text}>
            {row.original.text || "-"}
          </div>
        ),
      },
      {
        accessorKey: "risk",
        header: t("risk"),
        cell: ({ row }) => {
          const risk = row.original.risk;
          const option = riskOptions.find((item) => item.value === risk);
          return (
            <span
              className={`inline-flex rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${option?.className ?? "bg-license-surface text-dashboard-input-text"}`}
            >
              {option?.label ?? risk ?? "-"}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: t("actions"),
        cell: ({ row }) => (
          <div className="flex items-center gap-1 text-ldb-light">
            <Button
              render={<Link href={`/licenses/${row.original.id}/edit`} />}
              nativeButton={false}
              variant="ghost"
              size="icon-sm"
              aria-label={t("editLicense")}
              title={t("editLicense")}
            >
              <LocalIcon name="edit_24px.svg" size={20} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={deleting}
              onClick={() => onDelete(row.original)}
              aria-label={t("deleteLicense")}
              title={t("deleteLicense")}
              className="hover:bg-license-error-soft hover:text-license-error"
            >
              <LocalIcon name="delete_24px.svg" size={20} />
            </Button>
          </div>
        ),
      },
    ];
  }, [t, onDelete, deleting]);
  return (
    <DataTable
      data={licenses}
      columns={columns}
      getRowId={(license) => license.id}
      emptyMessage={emptyMessage}
      tableClassName="license-table min-w-license-table"
    />
  );
}
