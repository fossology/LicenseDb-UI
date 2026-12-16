// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { LocalIcon } from "@/components/ui/local-icon";
import { UsersTable } from "@/components/users-table";
import { TableFooter } from "@/components/ui/table-footer";
import { useRouter } from "@/i18n/navigation";
import { createUser } from "@/lib/users-client";
import { parseUserCreate } from "@/lib/users-data";
import type { UsersPageData, UsersLoadError } from "@/types/users";

export function UsersPage({
  data,
  loadError,
  page,
  limit,
  backendUrl,
}: {
  data: UsersPageData | null;
  loadError: UsersLoadError;
  page: number;
  limit: number;
  backendUrl: string;
}) {
  const t = useTranslations("UsersPage");
  const router = useRouter();
  const [isAdding, setIsAdding] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const displayNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const accessLevelRef = useRef<HTMLSelectElement>(null);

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
    const user = parseUserCreate({
      username: usernameRef.current?.value ?? "",
      displayName: displayNameRef.current?.value ?? "",
      email: emailRef.current?.value ?? "",
      password: passwordRef.current?.value ?? "",
      accessLevel: accessLevelRef.current?.value ?? "",
    });
    if (!user) {
      setFormError(true);
      return;
    }
    setFormError(false);
    setPending(true);
    try {
      await createUser(backendUrl, user);
      setIsAdding(false);
      router.refresh();
    } catch {
      setFormError(true);
    } finally {
      setPending(false);
    }
  }

  const users = data?.users ?? [];

  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 items-center justify-between gap-4 border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
      </header>
      <div className="w-full p-8">
        <section className="flex flex-wrap items-center justify-between gap-3 border border-dashboard-border bg-muted px-3 py-2.5">
          <div>
            <h2 className="text-base font-semibold">{t("addUserTitle")}</h2>
            <p className="mt-1 text-base text-dashboard-ink">
              {t("addUserDescription")}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setFormError(false);
              setIsAdding(true);
            }}
            className="h-10 rounded-sm bg-ldb-accent px-4 text-base text-ldb-text-active hover:bg-ldb-accent-hover"
          >
            <LocalIcon
              name="plus_24px.svg"
              size={20}
              className="brightness-0 invert"
            />{" "}
            {t("addUser")}
          </Button>
        </section>
        {data ? (
          <section className="mt-4">
            <UsersTable users={users} sortBy="accessLevel" />
            <TableFooter
              page={page}
              pageSize={limit}
              rowCount={users.length}
              total={data.total}
              onPageChange={(nextPage) => navigate(nextPage, limit)}
              onPageSizeChange={(nextLimit) => navigate(1, nextLimit)}
              pageSizeOptions={[10, 20]}
              labels={{
                showing: t("showing", {
                  from: users.length ? (page - 1) * limit + 1 : 0,
                  to: users.length ? (page - 1) * limit + users.length : 0,
                  total: data.total,
                }),
                previous: t("previous"),
                previousPage: t("previousPage"),
                next: t("next"),
                nextPage: t("nextPage"),
                currentPage: t("page", { page }),
                rowsPerPage: t("rowsPerPage"),
              }}
            />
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
        className="m-auto w-[calc(100%-2.5rem)] max-w-2xl rounded-sm bg-white p-8 text-dashboard-ink shadow-xl backdrop:bg-black/75"
      >
        {isAdding && (
          <form onSubmit={submitUser}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="add-user-dialog-title"
                  className="text-lg font-semibold"
                >
                  {t("addUserTitle")}
                </h2>
                <p className="mt-4 text-sm text-dashboard-ink">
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
                className="-mt-4 -mr-4"
              >
                <LocalIcon name="close_24px.svg" size={16} />
              </Button>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <label className="grid min-w-0 gap-2 text-sm">
                {t("username")}
                <input
                  required
                  ref={usernameRef}
                  name="username"
                  autoComplete="username"
                  placeholder={t("usernamePlaceholder")}
                  className="h-10 w-full min-w-0 rounded border border-dashboard-input-border px-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="grid min-w-0 gap-2 text-sm">
                {t("displayName")}
                <input
                  required
                  ref={displayNameRef}
                  name="displayName"
                  autoComplete="name"
                  placeholder={t("displayNamePlaceholder")}
                  className="h-10 w-full min-w-0 rounded border border-dashboard-input-border px-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="grid min-w-0 gap-2 text-sm">
                {t("email")}
                <input
                  required
                  ref={emailRef}
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder={t("emailPlaceholder")}
                  className="h-10 w-full min-w-0 rounded border border-dashboard-input-border px-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="grid min-w-0 gap-2 text-sm">
                {t("password")}
                <input
                  required
                  ref={passwordRef}
                  type="password"
                  name="password"
                  minLength={8}
                  autoComplete="new-password"
                  placeholder={t("passwordPlaceholder")}
                  className="h-10 w-full min-w-0 rounded border border-dashboard-input-border px-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
                />
              </label>
              <label className="relative grid min-w-0 gap-2 text-sm sm:col-span-2">
                {t("accessLevel")}
                <select
                  required
                  ref={accessLevelRef}
                  name="accessLevel"
                  defaultValue=""
                  className="h-10 w-full min-w-0 appearance-none rounded border border-dashboard-input-border bg-white pr-8 pl-3 font-normal focus:border-ldb-focus focus:outline-none focus:ring-2 focus:ring-ldb-focus/15"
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
                  className="pointer-events-none absolute right-2 bottom-3"
                />
              </label>
            </div>
            {formError && (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {t("createError")}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAdding(false)}
                disabled={pending}
                className="h-10 rounded-sm border-ldb-accent px-4 text-ldb-accent hover:text-ldb-accent-hover"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pending}
                className="h-10 rounded-sm bg-ldb-accent px-4 text-ldb-text-active hover:bg-ldb-accent-hover"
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
