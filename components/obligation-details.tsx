// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { classificationClass } from "@/lib/obligation-styles";

type Obligation = {
  id: string;
  topic: string;
  type: string;
  text: string;
  classification: string;
  category: string;
  comment: string;
  active: boolean;
  textUpdatable: boolean;
  licenseIds: string[];
};

async function getObligation(id: string) {
  const response = await fetch(`/api/obligations/${id}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load obligation");
  return ((await response.json()) as { data: Obligation }).data;
}

export function ObligationDetails({ id }: { id: string }) {
  const t = useTranslations("ObligationDetails");
  const query = useQuery({
    queryKey: ["obligation", id],
    queryFn: () => getObligation(id),
  });
  const obligation = query.data;

  if (query.isLoading)
    return (
      <main className="min-h-svh bg-background p-8 text-sm text-dashboard-muted">
        {t("loading")}
      </main>
    );
  if (query.isError || !obligation)
    return (
      <main className="min-h-svh bg-background p-8 text-sm text-destructive">
        {t("unavailable")}
      </main>
    );

  const status = [
    [t("textUpdatable"), obligation.textUpdatable],
    [t("active"), obligation.active],
  ].filter(([, enabled]) => enabled);
  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-dashboard-ink">
      <header className="shrink-0 border-b border-dashboard-divider px-4 py-3">
        <h1 className="text-base font-semibold text-dashboard-ink">
          {obligation.topic || t("title")}
        </h1>
        <p className="mt-1 text-[9px] text-dashboard-muted">
          <Link href="/obligations" className="text-ldb-light hover:underline">
            {t("list")}
          </Link>
          <span className="px-1 text-dashboard-muted">/</span>
          {obligation.topic || t("title")}
        </p>
      </header>
      <main className="grid min-h-0 flex-1 md:grid-cols-[minmax(19rem,0.92fr)_minmax(0,1fr)]">
        <section className="min-h-0 overflow-y-auto px-4 py-3">
          <dl className="grid gap-y-3 text-[10px]">
            <div>
              <dt className="text-[9px] text-dashboard-muted">{t("topic")}</dt>
              <dd className="mt-1">{obligation.topic || "-"}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-[9px] text-dashboard-muted">
                  {t("classification")}
                </dt>
                <dd className="mt-1">
                  <span
                    className={`rounded-sm px-1.5 py-0.5 ${classificationClass(obligation.classification)}`}
                  >
                    {obligation.classification || "-"}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[9px] text-dashboard-muted">
                  {t("category")}
                </dt>
                <dd className="mt-1">{obligation.category || "-"}</dd>
              </div>
            </div>
            <div>
              <dt className="text-[9px] text-dashboard-muted">{t("type")}</dt>
              <dd className="mt-1">{obligation.type || "-"}</dd>
            </div>
            <div>
              <dt className="text-[9px] text-dashboard-muted">
                {t("associatedLicenses")}
              </dt>
              <dd className="mt-1 break-all">
                {obligation.licenseIds.length
                  ? obligation.licenseIds.join(", ")
                  : t("notAvailable")}
              </dd>
            </div>
            <div>
              <dt className="text-[9px] text-dashboard-muted">{t("status")}</dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                {status.length
                  ? status.map(([label]) => (
                      <span
                        key={String(label)}
                        className="rounded-sm bg-obligation-surface-muted px-1.5 py-0.5 text-[9px]"
                      >
                        {label}
                      </span>
                    ))
                  : t("notAvailable")}
              </dd>
            </div>
            <div>
              <dt className="text-[9px] text-dashboard-muted">
                {t("comments")}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap">
                {obligation.comment || t("notAvailable")}
              </dd>
            </div>
            <div>
              <dt className="text-[9px] text-dashboard-muted">
                {t("obligationId")}
              </dt>
              <dd className="mt-1 break-all">{obligation.id}</dd>
            </div>
          </dl>
        </section>
        <section className="flex min-h-0 flex-col border-t border-dashboard-divider p-3 md:border-t-0 md:border-l">
          <label
            className="mb-1 text-[9px] text-dashboard-muted"
            htmlFor="obligation-text"
          >
            {t("fullText")}
          </label>
          <textarea
            id="obligation-text"
            readOnly
            value={obligation.text}
            className="min-h-0 flex-1 resize-none rounded-sm border border-dashboard-border bg-white p-2 text-[10px] leading-4 text-dashboard-muted outline-none"
          />
        </section>
      </main>
      <footer className="flex shrink-0 justify-end gap-3 border-t border-dashboard-divider px-4 py-3">
        <Link
          href="/obligations"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "rounded-sm border-ldb-light text-ldb-light hover:bg-obligation-accent-surface",
          )}
        >
          {t("backToList")}
        </Link>
        <Link
          href={`/obligations/${id}/edit`}
          className={cn(
            buttonVariants({ size: "sm" }),
            "rounded-sm bg-ldb-light text-white hover:bg-ldb-hover-shade",
          )}
        >
          <Pencil /> {t("edit")}
        </Link>
      </footer>
    </div>
  );
}
