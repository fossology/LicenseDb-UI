// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { type ColumnDef, type SortFn } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { DataTable, features } from "@/components/ui/data-table";
import type { UsersData } from "@/types/users";

export type UsersSortKey = "username" | "displayName" | "accessLevel";
type User = UsersData["users"][number];

const compareText: SortFn<typeof features, User> = (a, b, columnId) =>
  (a.getValue<string | null>(columnId) ?? "").localeCompare(
    b.getValue<string | null>(columnId) ?? "",
  );

export function UsersTable({
  users,
  sortBy,
}: {
  users: User[];
  sortBy: UsersSortKey;
}) {
  const t = useTranslations("UsersPage");
  const columns = useMemo<ColumnDef<typeof features, User>[]>(
    () => [
      { accessorKey: "username", header: t("username"), sortFn: compareText },
      {
        accessorKey: "displayName",
        header: t("displayName"),
        sortFn: compareText,
      },
      { accessorKey: "email", header: t("email") },
      {
        accessorKey: "accessLevel",
        header: t("accessLevel"),
        sortFn: compareText,
      },
    ],
    [t],
  );
  const sorting = useMemo(() => [{ id: sortBy, desc: false }], [sortBy]);
  return (
    <DataTable
      data={users}
      columns={columns}
      sorting={sorting}
      getRowId={(user) => user.id}
      emptyMessage={t("noUsers")}
      tableClassName="min-w-[43.75rem]"
    />
  );
}
