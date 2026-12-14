// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { type ColumnDef, type SortingFn } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { DataTable } from "@/components/ui/data-table";
import type { UsersData } from "@/types/users";

export type UsersSortKey = "username" | "displayName" | "accessLevel";
type User = UsersData["users"][number];

const compareText: SortingFn<User> = (a, b, columnId) =>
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
  const columns: ColumnDef<User>[] = [
    { accessorKey: "username", header: t("username"), sortingFn: compareText },
    {
      accessorKey: "displayName",
      header: t("displayName"),
      sortingFn: compareText,
    },
    { accessorKey: "email", header: t("email") },
    {
      accessorKey: "accessLevel",
      header: t("accessLevel"),
      sortingFn: compareText,
    },
  ];
  return (
    <DataTable
      data={users}
      columns={columns}
      sorting={[{ id: sortBy, desc: false }]}
      getRowId={(user) => user.id}
      emptyMessage={t("noUsers")}
      tableClassName="min-w-users-table"
    />
  );
}
