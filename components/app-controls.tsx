// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQueryClient } from "@tanstack/react-query";
import { signIn, signOut, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState, SubmitEvent } from "react";
import { LocalIcon } from "@/components/ui/local-icon";
import { useRouter } from "@/i18n/navigation";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { AuthMode } from "@/lib/auth-configuration";

export function AppControls({
  authConfigured,
  authMode,
  providerName,
  variant = "header",
}: {
  authConfigured: boolean;
  authMode: AuthMode | null;
  providerName: string;
  variant?: "header" | "sidebar";
}) {
  const t = useTranslations("Controls");
  const router = useRouter();
  const { data: session, status } = useSession();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [invalidCredentials, setInvalidCredentials] = useState(false);
  const authenticated = Boolean(session?.user?.id);
  const sidebar = variant === "sidebar";

  async function authenticate() {
    setPending(true);
    setError(false);

    try {
      const callbackUrl = window.location.href;
      queryClient.clear();
      if (authenticated) {
        await signOut({ callbackUrl, redirect: false });
        router.refresh();
      } else if (authMode === "credentials") {
        setFormOpen(true);
      } else {
        await signIn("oauth", { callbackUrl });
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  async function submitCredentials(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setError(false);
    setInvalidCredentials(false);
    try {
      const result = await signIn("credentials", {
        username: String(values.get("username") ?? ""),
        password: String(values.get("password") ?? ""),
        redirect: false,
        callbackUrl: window.location.href,
      });
      form.reset();
      if (result?.ok && !result.error) {
        queryClient.clear();
        setFormOpen(false);
        router.refresh();
      } else if (result?.error === "CredentialsSignin") {
        setInvalidCredentials(true);
      } else {
        setError(true);
      }
    } catch {
      form.reset();
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <header
      className={
        sidebar
          ? "flex w-full flex-col items-stretch gap-3 border-0 p-0 text-sm"
          : "flex w-full flex-wrap items-center justify-between gap-4 border-b border-zinc-200 p-4 text-sm dark:border-zinc-800"
      }
    >
      <LanguageSwitcher variant={sidebar ? "sidebar" : "default"} />
      <div
        className={
          sidebar
            ? "flex flex-col items-stretch gap-2"
            : "flex flex-wrap items-center gap-3"
        }
      >
        {authenticated && !sidebar && (
          <span>
            {t("account", { name: session?.user.name ?? t("unknownUser") })}
          </span>
        )}
        <button
          type="button"
          disabled={!authConfigured || pending || status === "loading"}
          title={!authConfigured ? t("unavailable") : undefined}
          className={
            sidebar
              ? "flex items-center justify-center gap-2 rounded border border-ldb-control-border px-3 py-2 text-ldb-text disabled:cursor-not-allowed disabled:opacity-50"
              : "flex items-center gap-2 rounded border border-zinc-300 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700"
          }
          onClick={authenticate}
        >
          {authenticated ? (
            <LocalIcon
              name="logout_24px.svg"
              size={16}
              className={sidebar ? "brightness-0 invert" : undefined}
            />
          ) : (
            <LocalIcon
              name="login_24px.svg"
              size={16}
              className={sidebar ? "brightness-0 invert" : undefined}
            />
          )}
          {status === "loading"
            ? t("loading")
            : authenticated
              ? t("signOut")
              : authMode === "oauth"
                ? t("oauthSignIn", { provider: providerName })
                : t("signIn")}
        </button>
        {error && <p role="alert">{t("error")}</p>}
      </div>
      {formOpen && authMode === "credentials" && !authenticated && (
        <form
          onSubmit={submitCredentials}
          className="flex w-full flex-col items-stretch gap-3"
          aria-label={t("signIn")}
        >
          <label className="flex min-w-0 flex-col gap-1">
            {t("username")}
            <input
              name="username"
              autoComplete="username"
              required
              maxLength={254}
              disabled={pending}
              className="w-full rounded border border-zinc-300 bg-background p-2 dark:border-zinc-700"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            {t("password")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={4096}
              disabled={pending}
              className="w-full rounded border border-zinc-300 bg-background p-2 dark:border-zinc-700"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="flex items-center justify-center gap-2 rounded border border-ldb-control-border px-3 py-2 disabled:opacity-50"
          >
            <LocalIcon
              name="login_24px.svg"
              size={16}
              className="brightness-0 invert"
            />
            {pending ? t("signingIn") : t("signIn")}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setFormOpen(false);
              setInvalidCredentials(false);
              setError(false);
            }}
            aria-label={t("cancel")}
            title={t("cancel")}
            className="flex h-10 w-10 items-center justify-center rounded border border-ldb-control-border"
          >
            <LocalIcon
              name="close_24px.svg"
              size={16}
              className="brightness-0 invert"
            />
          </button>
          {invalidCredentials && (
            <p role="alert" className="w-full">
              {t("invalidCredentials")}
            </p>
          )}
        </form>
      )}
    </header>
  );
}
