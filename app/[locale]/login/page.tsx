// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { LocalIcon } from "@/components/ui/local-icon";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginForm } from "@/components/login-form";
import { routing } from "@/i18n/routing";
import { getAuthOptions, isAuthConfigured } from "@/lib/auth";
import { getAuthConfiguration } from "@/lib/auth-configuration";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: "Login" });
  const { mode, providerName } = getAuthConfiguration();
  const authConfigured = isAuthConfigured();

  return (
    <Suspense fallback={<LoginFallback title={t("title")} />}>
      <LoginContent
        locale={locale}
        authConfigured={authConfigured}
        authMode={mode}
        providerName={providerName}
      />
    </Suspense>
  );
}

async function LoginContent({
  locale,
  authConfigured,
  authMode,
  providerName,
}: {
  locale: (typeof routing.locales)[number];
  authConfigured: boolean;
  authMode: ReturnType<typeof getAuthConfiguration>["mode"];
  providerName: string;
}) {
  if (authConfigured) {
    await connection();
    const session = await getServerSession(getAuthOptions());
    if (session?.user?.id) redirect(`/${locale}`);
  }

  const t = await getTranslations({ locale, namespace: "Login" });

  return (
    <main className="login-font relative flex min-h-svh items-center justify-center overflow-hidden bg-ldb-shell px-5 py-10 text-ldb-text">
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 hidden w-login-rail border-r border-ldb-border/70 bg-ldb-surface lg:block"
      />
      <div className="absolute top-6 right-6 z-10">
        <LanguageSwitcher variant="login" />
      </div>
      <section className="relative z-10 w-full max-w-login">
        <div className="mb-8 flex items-center justify-center gap-3 lg:justify-start">
          <span className="flex size-11 items-center justify-center rounded-md border border-ldb-control-border bg-ldb-popover">
            <LocalIcon name="licenses_outline.svg" size={20} />
          </span>
          <span className="text-2xl font-semibold text-white">LicenseDb</span>
        </div>
        <div className="rounded-lg border border-ldb-border bg-ldb-surface p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="mb-7">
            <div className="mb-4 flex size-10 items-center justify-center rounded-md bg-ldb-highlight text-ldb-text-highlight">
              <LocalIcon
                name="alert_success_outline.svg"
                size={20}
                className="brightness-0 invert"
              />
            </div>
            <h1 className="text-2xl font-semibold text-white">{t("title")}</h1>
            <p className="mt-2 text-sm leading-6 text-ldb-description">
              {t("description")}
            </p>
          </div>
          <LoginForm
            authConfigured={authConfigured}
            authMode={authMode}
            providerName={providerName}
          />
        </div>
        <p className="mt-6 text-center text-xs text-ldb-copyright">
          © 2026 LicenseDb
        </p>
      </section>
    </main>
  );
}

function LoginFallback({ title }: { title: string }) {
  return (
    <main className="login-font flex min-h-svh items-center justify-center bg-ldb-shell px-5 text-ldb-text">
      <section
        className="w-full max-w-login rounded-lg border border-ldb-border bg-ldb-surface p-8"
        aria-busy="true"
      >
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        <div className="mt-6 h-11 animate-pulse rounded-md bg-ldb-highlight" />
        <div className="mt-4 h-11 animate-pulse rounded-md bg-ldb-highlight" />
      </section>
    </main>
  );
}
