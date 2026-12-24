// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DataTable, features } from "@/components/ui/data-table";
import { LocalIcon } from "@/components/ui/local-icon";
import { TableFooter } from "@/components/ui/table-footer";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { createClient, revokeClient } from "@/lib/clients-client";
import type { Client } from "@/types/clients";

export function ManageClientsPage({
  clients,
  backendUrl,
}: {
  clients: Client[] | null;
  backendUrl: string;
}) {
  const t = useTranslations("ManageClients");
  const locale = useLocale();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [dialog, setDialog] = useState<"add" | Client | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialogRef.current;
    if (dialog && element && !element.open) element.showModal();
    if (!dialog && element?.open) element.close();
  }, [dialog]);

  const filtered = (clients ?? []).filter((client) =>
    [client.client_id, client.description ?? ""].some((value) =>
      value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
    ),
  );
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / pageSize)),
  );
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const columns = useMemo<ColumnDef<typeof features, Client>[]>(
    () => [
      { accessorKey: "client_id", header: t("clientId") },
      {
        accessorKey: "add_date",
        header: t("addDate"),
        cell: ({ row }) => {
          const date = new Date(row.original.add_date);
          return Number.isNaN(date.getTime())
            ? row.original.add_date || "-"
            : new Intl.DateTimeFormat(locale, { timeZone: "UTC" }).format(date);
        },
      },
      { accessorKey: "description", header: t("comment") },
      {
        id: "actions",
        header: t("actions"),
        cell: ({ row }) => (
          <div className="flex items-center gap-1 text-ldb-light">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled
              aria-label={t("editUnavailable", {
                clientId: row.original.client_id,
              })}
              title={t("editUnavailable", {
                clientId: row.original.client_id,
              })}
            >
              <LocalIcon name="edit_24px.svg" size={20} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("revokeClient", {
                clientId: row.original.client_id,
              })}
              title={t("revokeClient", { clientId: row.original.client_id })}
              onClick={() => {
                setError("");
                setDialog(row.original);
              }}
            >
              <LocalIcon name="delete_24px.svg" size={20} />
            </Button>
          </div>
        ),
      },
    ],
    [locale, t],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !dialog) return;
    setError("");
    setPending(true);
    try {
      if (dialog === "add") {
        const form = new FormData(event.currentTarget);
        const clientId = String(form.get("clientId") ?? "").trim();
        if (!clientId) {
          setError(t("invalidClientId"));
          return;
        }
        await createClient(
          backendUrl,
          clientId,
          String(form.get("description") ?? "").trim(),
        );
        setPage(1);
      } else {
        await revokeClient(backendUrl, dialog.client_id);
      }
      setDialog(null);
      router.refresh();
    } catch (caught) {
      setError(
        dialog === "add" && caught instanceof ApiError && caught.status === 409
          ? t("duplicateError")
          : t(dialog === "add" ? "createError" : "revokeError"),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
        <label className="relative block w-full max-w-56">
          <span className="sr-only">{t("search")}</span>
          <LocalIcon
            name="search_24px.svg"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dashboard-input-text"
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
        <section className="flex flex-wrap items-center justify-between gap-3 border border-dashboard-border bg-[#f6f6f6] px-3 py-2.5">
          <div>
            <h2 className="text-base font-semibold">{t("addTitle")}</h2>
            <p className="mt-1 text-base text-dashboard-ink">
              {t("addDescription")}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setError("");
              setDialog("add");
            }}
            className="h-10 rounded-sm bg-ldb-accent px-4 text-base text-ldb-text-active hover:bg-ldb-accent-hover"
          >
            <LocalIcon
              name="plus_24px.svg"
              size={20}
              className="brightness-0 invert"
            />
            {t("addClient")}
          </Button>
        </section>
        {clients ? (
          <section className="mt-4">
            <DataTable
              data={visible}
              columns={columns}
              getRowId={(client) => client.id || client.client_id}
              emptyMessage={t("noClients")}
              tableClassName="min-w-[40rem]"
            />
            <TableFooter
              page={currentPage}
              pageSize={pageSize}
              rowCount={visible.length}
              total={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              pageSizeOptions={[15, 30, 50]}
              labels={{
                showing: t("showing", {
                  from: visible.length ? (currentPage - 1) * pageSize + 1 : 0,
                  to: (currentPage - 1) * pageSize + visible.length,
                  total: filtered.length,
                }),
                previous: t("previous"),
                previousPage: t("previousPage"),
                next: t("next"),
                nextPage: t("nextPage"),
                currentPage: t("page", { page: currentPage }),
                rowsPerPage: t("rowsPerPage"),
              }}
            />
          </section>
        ) : (
          <div role="alert" className="mt-5">
            <p>{t("unavailable")}</p>
            <button
              type="button"
              onClick={() => router.refresh()}
              className="mt-4 text-ldb-accent underline hover:text-ldb-accent-hover"
            >
              {t("retry")}
            </button>
          </div>
        )}
      </div>
      <dialog
        ref={dialogRef}
        onClose={() => setDialog(null)}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        aria-labelledby="client-dialog-title"
        className="m-auto w-[calc(100%-2.5rem)] max-w-2xl rounded-sm bg-white p-8 text-dashboard-ink shadow-xl backdrop:bg-black/75"
      >
        {dialog && (
          <form onSubmit={submit}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="client-dialog-title" className="text-lg font-semibold">
                  {t(dialog === "add" ? "addTitle" : "revokeTitle")}
                </h2>
                <p className="mt-4 text-sm text-dashboard-ink">
                  {dialog === "add"
                    ? t("addDescription")
                    : t("revokeConfirm", { clientId: dialog.client_id })}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setDialog(null)}
                disabled={pending}
                aria-label={t("closeDialog")}
                className="-mt-4 -mr-4"
              >
                <LocalIcon name="close_24px.svg" size={16} />
              </Button>
            </div>
            {dialog === "add" && (
              <div className="mt-6 grid gap-6">
                <label className="grid min-w-0 gap-2 text-sm">
                  {t("clientId")}
                  <input
                    name="clientId"
                    required
                    autoComplete="off"
                    placeholder={t("clientIdPlaceholder")}
                    className="h-10 w-full min-w-0 rounded border border-dashboard-input-border px-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                  />
                </label>
                <label className="grid min-w-0 gap-2 text-sm">
                  {t("comments")}
                  <textarea
                    name="description"
                    rows={3}
                    placeholder={t("commentsPlaceholder")}
                    className="w-full min-w-0 rounded border border-dashboard-input-border p-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                  />
                </label>
              </div>
            )}
            {error && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-4">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setDialog(null)}
                className="h-10 rounded-sm border-ldb-accent px-4 text-ldb-accent hover:text-ldb-accent-hover"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pending}
                className="h-10 rounded-sm bg-ldb-accent px-4 text-ldb-text-active hover:bg-ldb-accent-hover"
              >
                {pending
                  ? t("saving")
                  : t(dialog === "add" ? "addClient" : "revoke")}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
