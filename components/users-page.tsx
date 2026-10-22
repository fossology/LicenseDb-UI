// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { LocalIcon } from "@/components/ui/local-icon";
import { useRouter } from "@/i18n/navigation";
import type { UsersData, UsersLoadError } from "@/types/users";

type SortKey = "username" | "displayName" | "accessLevel";

export function UsersPage({
  data,
  loadError,
  page,
  limit,
}: {
  data: UsersData | null;
  loadError: UsersLoadError;
  page: number;
  limit: number;
}) {
  const t = useTranslations("UsersPage");
  const router = useRouter();
  const [sortBy, setSortBy] = useState<SortKey>("accessLevel");
  const [isAdding, setIsAdding] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isAdding && dialog && !dialog.open) dialog.showModal();
    if (!isAdding && dialog?.open) dialog.close();
  }, [isAdding]);

  function navigate(nextPage: number, nextLimit: number) {
    router.push(`/users?page=${nextPage}&limit=${nextLimit}`);
  }

  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    setFormError(false);
    setPending(true);
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_name: values.get("username"),
          display_name: values.get("displayName"),
          user_email: values.get("email"),
          user_level: values.get("accessLevel"),
          user_password: values.get("password"),
        }),
      });
      if (!response.ok) throw new Error("Unable to create user");
      setIsAdding(false);
      router.refresh();
    } catch {
      setFormError(true);
    } finally {
      setPending(false);
    }
  }

  const users = [...(data?.users ?? [])].sort((a, b) =>
    (a[sortBy] ?? "").localeCompare(b[sortBy] ?? ""),
  );

  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 items-center justify-between gap-4 border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
        <label className="relative">
          <span className="sr-only">{t("sortBy")}</span>
          <select
            value={sortBy}
            title={t("sortScope")}
            onChange={(event) => {
              const value = event.target.value;
              if (
                value === "accessLevel" ||
                value === "username" ||
                value === "displayName"
              )
                setSortBy(value);
            }}
            className="h-9 w-48 appearance-none rounded border border-dashboard-input-border bg-white pr-9 pl-3 text-sm text-dashboard-input-text outline-none focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 sm:w-60"
          >
            <option value="accessLevel">{t("sortByAccessLevel")}</option>
            <option value="username">{t("sortByUsername")}</option>
            <option value="displayName">{t("sortByDisplayName")}</option>
          </select>
          <LocalIcon
            name="chevron_down_24px.svg"
            size={16}
            className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2"
          />
        </label>
      </header>
      <div className="w-full p-8">
        <section className="flex flex-wrap items-center justify-between gap-3 border border-dashboard-border bg-muted px-3 py-2.5">
          <div>
            <h2 className="text-sm font-semibold">{t("addUserTitle")}</h2>
            <p className="mt-1 text-xs text-dashboard-ink">
              {t("addUserDescription")}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setFormError(false);
              setIsAdding(true);
            }}
            className="h-8 rounded-sm bg-ldb-accent px-3 text-xs text-ldb-text-active hover:bg-ldb-accent-hover"
          >
            <LocalIcon
              name="plus_24px.svg"
              size={16}
              className="brightness-0 invert"
            />{" "}
            {t("addUser")}
          </Button>
        </section>
        {data ? (
          <section className="mt-4">
            <div className="overflow-x-auto rounded-sm border border-dashboard-border bg-white">
              <table className="w-full min-w-users-table table-fixed text-left text-xs">
                <thead className="bg-muted text-dashboard-ink">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      {t("username")}
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t("displayName")}
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t("email")}
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t("accessLevel")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dashboard-divider">
                  {users.length ? (
                    users.map((user) => (
                      <tr key={user.id} className="text-dashboard-row">
                        <td className="px-4 py-3 font-medium">
                          {user.username}
                        </td>
                        <td className="px-4 py-3">{user.displayName ?? "-"}</td>
                        <td className="px-4 py-3">{user.email ?? "-"}</td>
                        <td className="px-4 py-3">{user.accessLevel ?? "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-dashboard-muted"
                      >
                        {t("noUsers")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-dashboard-ink">
              <span>
                {t("showing", {
                  from: users.length ? (page - 1) * limit + 1 : 0,
                  to: users.length ? (page - 1) * limit + users.length : 0,
                })}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={page <= 1}
                  onClick={() => navigate(page - 1, limit)}
                  aria-label={t("previousPage")}
                  className="h-7 gap-1 px-2 text-xs text-ldb-accent hover:text-ldb-accent-hover"
                >
                  <LocalIcon name="arrow_left_24px.svg" size={14} />{" "}
                  {t("previous")}
                </Button>
                <span
                  aria-label={t("page", { page })}
                  aria-current="page"
                  className="flex h-6 min-w-6 items-center justify-center rounded-sm bg-ldb-accent px-1 text-ldb-text-active"
                >
                  {page}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={users.length < limit}
                  onClick={() => navigate(page + 1, limit)}
                  aria-label={t("nextPage")}
                  className="h-7 gap-1 px-2 text-xs text-ldb-accent hover:text-ldb-accent-hover"
                >
                  {t("next")}{" "}
                  <LocalIcon name="arrow_right_24px.svg" size={14} />
                </Button>
              </div>
              <label className="relative flex items-center gap-2">
                <span>{t("rowsPerPage")}</span>
                <select
                  value={limit}
                  onChange={(event) => navigate(1, Number(event.target.value))}
                  className="h-7 appearance-none rounded border border-dashboard-input-border bg-white pr-7 pl-2 text-dashboard-input-text"
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                </select>
                <LocalIcon
                  name="chevron_down_24px.svg"
                  size={14}
                  className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2"
                />
              </label>
            </footer>
          </section>
        ) : (
          <div role="alert" className="mt-5">
            <p>{t(loadError)}</p>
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
        onClose={() => setIsAdding(false)}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        aria-labelledby="add-user-dialog-title"
        className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-sm bg-white p-6 text-dashboard-ink shadow-xl backdrop:bg-black/75"
      >
        {isAdding && (
          <form onSubmit={submitUser}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="add-user-dialog-title"
                  className="text-base font-semibold"
                >
                  {t("addUserTitle")}
                </h2>
                <p className="mt-1 text-xs text-dashboard-ink">
                  {t("addUserDescription")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setIsAdding(false)}
                disabled={pending}
                aria-label={t("closeDialog")}
              >
                <LocalIcon name="close_24px.svg" size={16} />
              </Button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-medium">
                {t("username")}
                <input
                  required
                  name="username"
                  autoComplete="username"
                  placeholder={t("usernamePlaceholder")}
                  className="h-9 rounded border border-dashboard-input-border px-2 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("displayName")}
                <input
                  required
                  name="displayName"
                  autoComplete="name"
                  placeholder={t("displayNamePlaceholder")}
                  className="h-9 rounded border border-dashboard-input-border px-2 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("email")}
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder={t("emailPlaceholder")}
                  className="h-9 rounded border border-dashboard-input-border px-2 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("password")}
                <input
                  required
                  type="password"
                  name="password"
                  minLength={8}
                  autoComplete="new-password"
                  placeholder={t("passwordPlaceholder")}
                  className="h-9 rounded border border-dashboard-input-border px-2 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="relative grid gap-1 text-xs font-medium sm:col-span-2">
                {t("accessLevel")}
                <select
                  required
                  name="accessLevel"
                  defaultValue=""
                  className="h-9 appearance-none rounded border border-dashboard-input-border bg-white pr-8 pl-2 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                >
                  <option value="" disabled>
                    {t("select")}
                  </option>
                  <option value="USER">{t("userAccessLevel")}</option>
                  <option value="ADMIN">{t("adminAccessLevel")}</option>
                </select>
                <LocalIcon
                  name="chevron_down_24px.svg"
                  size={16}
                  className="pointer-events-none absolute right-2 bottom-2.5"
                />
              </label>
            </div>
            {formError && (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {t("createError")}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAdding(false)}
                disabled={pending}
                className="rounded-sm border-ldb-accent text-ldb-accent hover:text-ldb-accent-hover"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pending}
                className="rounded-sm bg-ldb-accent text-ldb-text-active hover:bg-ldb-accent-hover"
              >
                {pending ? t("creating") : t("addUser")}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
