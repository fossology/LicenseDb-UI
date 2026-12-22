// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { LicensesTable } from "@/components/licenses-table";
import { Button } from "@/components/ui/button";
import { LocalIcon } from "@/components/ui/local-icon";
import { TableFooter } from "@/components/ui/table-footer";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  deactivateLicense,
  getLicenses,
  type LicenseListQuery,
} from "@/lib/licenses-client";
import type { License } from "@/types/licenses";

type LicenseListData = Awaited<ReturnType<typeof getLicenses>>;

export function LicensesPage() {
  const t = useTranslations("LicensesPage");
  const users = useTranslations("UsersPage");
  const baseUrl = useLicenseApiUrl();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState("");
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const searchPending = search.trim() !== debouncedSearch;
  const query: LicenseListQuery = {
    page,
    limit,
    search: debouncedSearch,
    sortOrder: "asc",
  };
  const licensesQuery = useQuery({
    queryKey: ["licenses", query],
    queryFn: () => getLicenses(baseUrl, query),
    enabled: !searchPending,
  });
  const licenses = searchPending ? [] : (licensesQuery.data?.data ?? []);
  const pagination = searchPending ? undefined : licensesQuery.data?.pagination;
  const deletion = useMutation({
    mutationFn: ({ id }: { id: string; query: LicenseListQuery }) =>
      deactivateLicense(baseUrl, id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["licenses"] });
    },
    onSuccess: (_result, { id, query: deletedFrom }) => {
      const key = ["licenses", deletedFrom];
      const previous = queryClient.getQueryData<LicenseListData>(key);
      if (previous?.data.some((license) => license.id === id)) {
        const resourceCount = Math.max(
          0,
          previous.pagination.resourceCount - 1,
        );
        queryClient.setQueryData<LicenseListData>(key, {
          ...previous,
          data: previous.data.filter((license) => license.id !== id),
          pagination: {
            ...previous.pagination,
            resourceCount,
            totalPages: Math.max(
              1,
              Math.ceil(resourceCount / deletedFrom.limit),
            ),
          },
        });
        if (previous.data.length === 1 && deletedFrom.page > 1) {
          setPage((current) =>
            current === deletedFrom.page ? current - 1 : current,
          );
        }
      }
      setSelectedLicense(null);
    },
    onSettled: async (_result, _error, { id }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["licenses"] }),
        queryClient.invalidateQueries({ queryKey: ["license", id] }),
      ]);
    },
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (selectedLicense && dialog && !dialog.open) dialog.showModal();
    if (!selectedLicense && dialog?.open) dialog.close();
  }, [selectedLicense]);

  return (
    <div className="min-h-svh bg-white pt-4 text-dashboard-ink">
      <header className="mx-8 flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
        <label className="relative block w-full max-w-56">
          <span className="sr-only">{t("search")}</span>
          <LocalIcon
            name="search_24px.svg"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dashboard-input-text"
          />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            type="search"
            placeholder={t("search")}
            className="h-10 w-full rounded border border-dashboard-input-border bg-white pr-3 pl-9 text-sm text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15"
          />
        </label>
      </header>

      <div className="w-full p-8">
        <section>
          <LicensesTable
            licenses={licenses}
            onDelete={(license) => {
              deletion.reset();
              setSelectedLicense(license);
            }}
            deleting={deletion.isPending}
            emptyMessage={
              searchPending
                ? t("loading")
                : licensesQuery.isError
                  ? t("unavailable")
                  : licensesQuery.isLoading
                    ? t("loading")
                    : t("noLicenses")
            }
          />
          {pagination ? (
            <TableFooter
              page={page}
              pageSize={limit}
              rowCount={licenses.length}
              total={pagination.resourceCount}
              onPageChange={setPage}
              onPageSizeChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
              pageSizeOptions={[15, 30]}
              labels={{
                showing: t("showing", {
                  from: licenses.length ? (page - 1) * limit + 1 : 0,
                  to: licenses.length
                    ? (page - 1) * limit + licenses.length
                    : 0,
                  total: pagination.resourceCount,
                }),
                previous: users("previous"),
                previousPage: t("previousPage"),
                next: users("next"),
                nextPage: t("nextPage"),
                currentPage: users("page", { page }),
                rowsPerPage: t("rowsPerPage"),
              }}
            />
          ) : null}
        </section>
      </div>
      <dialog
        ref={dialogRef}
        onClose={() => setSelectedLicense(null)}
        onCancel={(event) => {
          if (deletion.isPending) event.preventDefault();
        }}
        aria-labelledby="delete-license-dialog-title"
        className="m-auto w-(--license-dialog-width) max-w-2xl rounded-sm bg-white p-8 text-dashboard-ink shadow-xl backdrop:bg-black/75"
      >
        {selectedLicense ? (
          <div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-license-warning-soft">
                  <LocalIcon name="alert_warning_fill.svg" size={20} />
                </span>
                <h2
                  id="delete-license-dialog-title"
                  className="text-lg font-semibold"
                >
                  {t("deleteTitle")}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={deletion.isPending}
                onClick={() => setSelectedLicense(null)}
                aria-label={t("closeDeleteDialog")}
              >
                <LocalIcon name="close_24px.svg" />
              </Button>
            </div>
            <p className="mt-4 text-sm">
              {t("deleteConfirm", {
                name:
                  selectedLicense.shortName ||
                  selectedLicense.spdxId ||
                  selectedLicense.id,
              })}
            </p>
            <p className="mt-2 text-sm">{t("deleteWarning")}</p>
            {deletion.isError ? (
              <p role="alert" className="mt-4 text-sm text-license-error">
                {t("deleteError")}
              </p>
            ) : null}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={deletion.isPending}
                onClick={() => setSelectedLicense(null)}
                className="h-10 rounded-sm border-ldb-light px-4 text-sm text-ldb-light hover:bg-license-accent-soft"
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                disabled={deletion.isPending}
                onClick={() =>
                  deletion.mutate({ id: selectedLicense.id, query })
                }
                className="h-10 rounded-sm bg-license-risk-red px-4 text-sm text-white hover:bg-license-error"
              >
                {deletion.isPending ? t("deleting") : t("delete")}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
