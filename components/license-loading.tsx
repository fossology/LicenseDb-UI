// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useTranslations } from "next-intl";

export function LicenseLoading({ edit }: { edit: boolean }) {
  const form = useTranslations("LicenseForm");
  const details = useTranslations("LicenseDetails");
  const title = edit ? form("editTitle") : details("title");
  const loading = edit ? form("loading") : details("loading");

  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 shrink-0 items-center border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {title}
        </h1>
      </header>
      <main
        className="min-h-0 flex-1 p-8 text-sm text-dashboard-input-text"
        role="status"
        aria-busy="true"
      >
        {loading}
      </main>
    </div>
  );
}
