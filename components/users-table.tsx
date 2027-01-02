// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { DataTable, features } from "@/components/ui/data-table";
import type { UsersData } from "@/types/users";

type User = UsersData["users"][number];

export function UsersTable({ users }: { users: User[] }) {
  const t = useTranslations("UsersPage");
  const columns = useMemo<ColumnDef<typeof features, User>[]>(
    () => [
      { accessorKey: "username", header: t("username") },
      {
        accessorKey: "displayName",
        header: t("displayName"),
      },
      { accessorKey: "email", header: t("email") },
      {
        accessorKey: "accessLevel",
        header: t("accessLevel"),
      },
    ],
    [t],
  );
  return (
    <DataTable
      data={users}
      columns={columns}
      getRowId={(user) => user.id}
      emptyMessage={t("noUsers")}
      tableClassName="min-w-[43.75rem]"
    />
  );
}
