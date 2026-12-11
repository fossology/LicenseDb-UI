// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useState, type SubmitEvent } from "react";
import { LocalIcon } from "@/components/ui/local-icon";
import type { AuthMode } from "@/lib/auth-configuration";

export function LoginForm({
  authConfigured,
  authMode,
  providerName,
}: {
  authConfigured: boolean;
  authMode: AuthMode | null;
  providerName: string;
}) {
  const t = useTranslations("Login");
  const locale = useLocale();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"credentials" | "general" | null>(null);

  async function submitCredentials(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        username: String(values.get("username") ?? ""),
        password: String(values.get("password") ?? ""),
        redirect: false,
        callbackUrl: `${window.location.origin}/${locale}`,
      });

      if (result?.ok && !result.error) {
        router.replace("/");
        router.refresh();
      } else if (result?.error === "CredentialsSignin") {
        setError("credentials");
      } else {
        setError("general");
      }
    } catch {
      setError("general");
    } finally {
      setPending(false);
    }
  }

  async function submitOAuth() {
    setPending(true);
    setError(null);
    try {
      await signIn("oauth", {
        callbackUrl: `${window.location.origin}/${locale}`,
      });
    } catch {
      setError("general");
      setPending(false);
    }
  }

  if (authMode === "credentials") {
    return (
      <form onSubmit={submitCredentials} className="space-y-5">
        <label className="block space-y-2 text-sm font-medium text-ldb-text">
          <span>{t("username")}</span>
          <span className="flex h-11 items-center gap-3 rounded-md border border-ldb-control-border bg-ldb-input px-3 focus-within:border-ldb-focus focus-within:ring-2 focus-within:ring-ldb-focus/30">
            <LocalIcon
              name="user_outline.svg"
              size={16}
              className="brightness-0 invert opacity-70"
            />
            <input
              name="username"
              autoComplete="username"
              required
              maxLength={254}
              disabled={!authConfigured || pending}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ldb-placeholder"
            />
          </span>
        </label>
        <label className="block space-y-2 text-sm font-medium text-ldb-text">
          <span>{t("password")}</span>
          <span className="flex h-11 items-center gap-3 rounded-md border border-ldb-control-border bg-ldb-input px-3 focus-within:border-ldb-focus focus-within:ring-2 focus-within:ring-ldb-focus/30">
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={4096}
              disabled={!authConfigured || pending}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ldb-placeholder"
            />
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-ldb-error">
            {error === "credentials" ? t("invalidCredentials") : t("error")}
          </p>
        )}
        {!authConfigured && (
          <p role="status" className="text-sm text-ldb-text-muted">
            {t("unavailable")}
          </p>
        )}
        <button
          type="submit"
          disabled={!authConfigured || pending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-ldb-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-ldb-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
            />
          ) : (
            <LocalIcon
              name="arrow_right_24px.svg"
              size={16}
              className="brightness-0 invert"
            />
          )}
          {pending ? t("signingIn") : t("submit")}
        </button>
      </form>
    );
  }

  if (authMode === "oauth") {
    return (
      <div className="space-y-5">
        {error && (
          <p role="alert" className="text-sm text-ldb-error">
            {t("error")}
          </p>
        )}
        {!authConfigured && (
          <p role="status" className="text-sm text-ldb-text-muted">
            {t("unavailable")}
          </p>
        )}
        <button
          type="button"
          disabled={!authConfigured || pending}
          onClick={submitOAuth}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-ldb-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-ldb-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
            />
          ) : (
            <LocalIcon
              name="arrow_right_24px.svg"
              size={16}
              className="brightness-0 invert"
            />
          )}
          {pending
            ? t("signingIn")
            : t("oauthSignIn", { provider: providerName })}
        </button>
      </div>
    );
  }

  return (
    <p role="status" className="text-sm text-ldb-text-muted">
      {t("unavailable")}
    </p>
  );
}
