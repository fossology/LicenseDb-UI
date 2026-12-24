// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { ObligationClassification } from "@/components/obligation-classification";
import { ObligationSimilarity } from "@/components/obligation-similarity";
import { ObligationStatus } from "@/components/obligation-status";
import { ActionButton } from "@/components/ui/action-button";
import { LocalIcon } from "@/components/ui/local-icon";
import { getObligation, getObligationSettings } from "@/lib/obligations-client";

export function ObligationDetails({ id }: { id: string }) {
  const t = useTranslations("ObligationDetails");
  const settings = useTranslations("ObligationSettings");
  const compare = useTranslations("CompareObligations");
  const baseUrl = useObligationApiUrl();
  const query = useQuery({
    queryKey: ["obligation", id],
    queryFn: () => getObligation(baseUrl, id),
  });
  const options = useQuery({
    queryKey: ["obligation-settings"],
    queryFn: () => getObligationSettings(baseUrl),
  });
  if (query.isLoading) return <div className="p-8">{t("loading")}</div>;
  if (query.isError || !query.data)
    return (
      <div role="alert" className="p-8 text-destructive">
        {t("unavailable")}
      </div>
    );
  const item = query.data;
  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 shrink-0 items-center border-b border-dashboard-header-border py-2 pl-12 md:pl-0">
        <div>
          <h1 className="text-2xl font-semibold text-dashboard-heading">
            {item.topic}
          </h1>
          <p className="mt-0.5 text-sm text-dashboard-input-text">
            <Link
              href="/obligations"
              className="text-ldb-light hover:underline"
            >
              {t("list")}
            </Link>
            {" / "}
            {item.topic}
          </p>
        </div>
      </header>
      <main className="grid min-h-0 flex-1 content-start gap-8 overflow-y-auto p-8 md:grid-cols-2">
        <section>
          {options.isError && (
            <p role="alert" className="mb-4 text-license-error">
              {settings("unavailable")}
            </p>
          )}
          <dl className="grid content-start gap-4 text-base break-words">
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("topic")}
              </dt>
              <dd>{item.topic}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-sm text-dashboard-input-text">
                  {t("classification")}
                </dt>
                <dd>
                  <ObligationClassification
                    value={item.classification}
                    settings={options.data?.classification ?? []}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-sm text-dashboard-input-text">
                  {t("category")}
                </dt>
                <dd>{item.category}</dd>
              </div>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">{t("type")}</dt>
              <dd>{item.type}</dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("associatedLicenses")}
              </dt>
              <dd className="break-all">
                {item.license_ids?.join(", ") || t("notAvailable")}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("status")}
              </dt>
              <dd className="mt-1">
                <ObligationStatus
                  active={item.active}
                  textUpdatable={item.text_updatable}
                />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("comments")}
              </dt>
              <dd className="whitespace-pre-wrap">
                {item.comment || t("notAvailable")}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("obligationId")}
              </dt>
              <dd className="break-all">{item.id}</dd>
            </div>
          </dl>
        </section>
        <section className="grid min-w-0 content-start gap-3">
          <label className="grid gap-2 text-sm font-medium">
            <span>
              {t("fullText")}
              <span aria-hidden="true" className="ml-0.5 text-license-error">
                *
              </span>
            </span>
            <textarea
              readOnly
              value={item.text}
              className="min-h-72 w-full resize-y rounded border border-dashboard-input-border bg-white p-3 text-sm font-normal text-dashboard-input-text md:min-h-96"
            />
          </label>
          <ObligationSimilarity text={item.text} excludeId={id} />
        </section>
      </main>
      <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-dashboard-border bg-white px-8 py-3">
        <ActionButton
          variant="outline"
          render={
            <Link
              href={`/obligations/compare?first=${encodeURIComponent(id)}`}
            />
          }
          nativeButton={false}
        >
          {compare("title")}
        </ActionButton>
        <ActionButton
          render={<Link href={`/obligations/${encodeURIComponent(id)}/edit`} />}
          nativeButton={false}
        >
          <LocalIcon name="edit_24px.svg" className="brightness-0 invert" />
          {t("edit")}
        </ActionButton>
      </footer>
    </div>
  );
}
