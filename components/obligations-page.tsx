// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { ObligationsTable } from "@/components/obligations-table";
import { ActionButton } from "@/components/ui/action-button";
import { LocalIcon } from "@/components/ui/local-icon";
import { TableFooter } from "@/components/ui/table-footer";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  deactivateObligation,
  getObligationSettings,
  listObligations,
} from "@/lib/obligations-client";
import type { Obligation, Setting } from "@/types/obligations";

const EMPTY_CLASSIFICATIONS: Setting[] = [];

export function ObligationsPage() {
  const t = useTranslations("ObligationsPage");
  const users = useTranslations("UsersPage");
  const settings = useTranslations("ObligationSettings");
  const baseUrl = useObligationApiUrl();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const searchPending = search.trim() !== debouncedSearch;
  const [selected, setSelected] = useState<Obligation | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useQuery({
    queryKey: ["obligations", page, limit, debouncedSearch],
    queryFn: () =>
      listObligations(baseUrl, {
        page,
        limit,
        search: debouncedSearch,
        orderBy: "asc",
      }),
    enabled: !searchPending,
  });
  const options = useQuery({
    queryKey: ["obligation-settings"],
    queryFn: () => getObligationSettings(baseUrl),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deactivateObligation(baseUrl, id),
    onSuccess: async (_result, id) => {
      if (page > 1 && list.data?.data.length === 1) setPage(page - 1);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["obligations"] }),
        client.invalidateQueries({ queryKey: ["obligation", id] }),
      ]);
      dialog.current?.close();
      setSelected(null);
      heading.current?.focus();
    },
  });
  const resetDelete = remove.reset;
  const selectForDelete = useCallback(
    (obligation: Obligation) => {
      resetDelete();
      setSelected(obligation);
    },
    [resetDelete],
  );
  useEffect(() => {
    if (selected && dialog.current && !dialog.current.open)
      dialog.current.showModal();
    if (!selected && dialog.current?.open) dialog.current.close();
  }, [selected]);
  const rows = searchPending ? [] : (list.data?.data ?? []);
  return (
    <div className="min-h-svh bg-white pt-4 text-dashboard-ink">
      <header className="mx-8 flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-semibold text-dashboard-heading"
        >
          {t("title")}
        </h1>
        <label className="relative block w-full max-w-56">
          <span className="sr-only">{t("search")}</span>
          <LocalIcon
            name="search_24px.svg"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dashboard-input-text"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t("search")}
            className="h-10 w-full rounded border border-dashboard-input-border bg-white pr-3 pl-9 text-sm text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15"
          />
        </label>
      </header>
      <div className="w-full p-8">
        {options.isError && <p role="alert">{settings("unavailable")}</p>}
        {searchPending || list.isLoading ? (
          <p>{t("loading")}</p>
        ) : list.isError ? (
          <p role="alert">{t("unavailable")}</p>
        ) : (
          <section className="min-w-0">
            <ObligationsTable
              obligations={rows}
              classifications={
                options.data?.classification ?? EMPTY_CLASSIFICATIONS
              }
              emptyMessage={t("noObligations")}
              onDelete={selectForDelete}
              deleting={remove.isPending}
            />
            <TableFooter
              page={page}
              pageSize={limit}
              rowCount={rows.length}
              total={list.data?.total ?? 0}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPage(1);
                setLimit(size);
              }}
              pageSizeOptions={[15, 30]}
              labels={{
                showing: t("showing", {
                  from: rows.length ? (page - 1) * limit + 1 : 0,
                  to: rows.length ? (page - 1) * limit + rows.length : 0,
                  total: list.data?.total ?? 0,
                }),
                previous: users("previous"),
                previousPage: users("previousPage"),
                next: users("next"),
                nextPage: users("nextPage"),
                currentPage: users("page", { page }),
                rowsPerPage: t("rowsPerPage"),
              }}
            />
          </section>
        )}
      </div>
      <dialog
        ref={dialog}
        onClose={() => setSelected(null)}
        onCancel={(event) => {
          if (remove.isPending) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            if (!remove.isPending) setSelected(null);
          }
        }}
        aria-labelledby="delete-obligation-title"
        className="m-auto w-full max-w-md rounded-sm bg-white p-8 shadow-xl backdrop:bg-black/75"
      >
        {selected && (
          <>
            <h2 id="delete-obligation-title" className="text-lg font-semibold">
              {t("deleteTitle")}
            </h2>
            <p className="mt-4">
              {t("deleteConfirm", { name: selected.topic })}
            </p>
            {remove.isError && (
              <p role="alert" className="mt-3 text-destructive">
                {t("deleteError")}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <ActionButton
                variant="outline"
                disabled={remove.isPending}
                onClick={() => setSelected(null)}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton
                variant="destructive"
                disabled={remove.isPending}
                onClick={() => remove.mutate(selected.id)}
              >
                {remove.isPending ? t("deleting") : t("delete")}
              </ActionButton>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
