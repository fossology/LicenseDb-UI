// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { LicenseLoading } from "@/components/license-loading";
import { LicenseStatus } from "@/components/license-status";
import { SimilarLicenses } from "@/components/similar-licenses";
import { getLicense } from "@/lib/licenses-client";
import { getLicenseExternalFields } from "@/lib/external-ref-config";

export function LicenseDetails({ id }: { id: string }) {
  const t = useTranslations("LicenseDetails");
  const router = useRouter();
  const baseUrl = useLicenseApiUrl();
  const query = useQuery({
    queryKey: ["license", id],
    queryFn: () => getLicense(baseUrl, id),
  });
  const externalFieldsQuery = useQuery({
    queryKey: ["external-ref", "license"],
    queryFn: getLicenseExternalFields,
  });
  const license = query.data;
  if (query.isLoading) return <LicenseLoading edit={false} />;
  if (query.isError || !license)
    return (
      <main className="min-h-svh bg-license-surface p-8 text-sm text-license-error">
        {t("unavailable")}
      </main>
    );

  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-4 border-b border-dashboard-header-border py-2 pl-12 md:pl-0">
        <div>
          <h1 className="text-2xl font-semibold text-dashboard-heading">
            {license.shortName || t("title")}
          </h1>
          <p className="mt-0.5 text-sm text-dashboard-input-text">
            <Link href="/licenses" className="text-ldb-light hover:underline">
              {t("licenseList")}
            </Link>{" "}
            / {license.shortName || t("title")}
          </p>
        </div>
        <p className="text-sm text-dashboard-input-text">
          {t("licenseId", { id: license.id })}
        </p>
      </header>
      <main className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
        <section className="min-w-0 p-8 md:min-h-0 md:overflow-y-auto">
          <dl className="grid gap-y-4 text-base break-words">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-sm text-dashboard-input-text">
                  {t("shortName")}
                </dt>
                <dd>{license.shortName || "-"}</dd>
              </div>
              <div>
                <dt className="text-sm text-dashboard-input-text">
                  {t("spdxId")}
                </dt>
                <dd>{license.spdxId || "-"}</dd>
              </div>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("fullName")}
              </dt>
              <dd>{license.fullName || "-"}</dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">{t("url")}</dt>
              <dd>{license.url || "-"}</dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("source")}
              </dt>
              <dd>{license.source || "-"}</dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("notes")}
              </dt>
              <dd>{license.notes || "-"}</dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("licenseStatus")}
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                <LicenseStatus license={license} />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">{t("risk")}</dt>
              <dd>{license.risk ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("obligation")}
              </dt>
              <dd>
                {license.obligationIds.length
                  ? license.obligationIds.join(", ")
                  : t("notAvailable")}
              </dd>
            </div>
            {externalFieldsQuery.isError ? (
              <div role="alert" className="text-license-error">
                {t("externalFieldsError")}
              </div>
            ) : null}
            {externalFieldsQuery.data?.map((field) => (
              <div key={field.name}>
                <dt className="text-sm text-dashboard-input-text">
                  {field.label}
                </dt>
                <dd className="whitespace-pre-wrap">
                  {license.externalRef[field.name] == null
                    ? t("notAvailable")
                    : String(license.externalRef[field.name])}
                </dd>
              </div>
            ))}
            <div>
              <dt className="text-sm text-dashboard-input-text">
                {t("otherLicenseName")}
              </dt>
              <dd>{t("notAvailable")}</dd>
            </div>
          </dl>
        </section>
        <section className="flex min-h-72 min-w-0 flex-col overflow-y-auto border-t border-dashboard-border p-8 md:min-h-0 md:border-t-0 md:border-l">
          <h2 className="mb-1 text-sm text-dashboard-input-text">
            {t("text")}
          </h2>
          <pre className="min-h-40 flex-1 overflow-auto whitespace-pre-wrap border border-dashboard-border p-3 font-sans text-sm break-words text-dashboard-ink">
            {license.text}
          </pre>
          <div className="mt-4">
            <SimilarLicenses
              text={license.text}
              currentId={license.id}
              onCompare={(matchId) => {
                const params = new URLSearchParams({
                  first: license.id,
                  second: matchId,
                });
                router.push(`/licenses/compare?${params}`);
              }}
            />
          </div>
        </section>
      </main>
      <footer className="flex shrink-0 justify-end gap-3 border-t border-dashboard-border bg-white px-8 py-3">
        <Button
          render={<Link href={`/licenses/compare?first=${id}`} />}
          nativeButton={false}
          variant="outline"
          size="sm"
          className="h-10 rounded-sm border-ldb-light px-4 text-sm text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover"
        >
          {" "}
          {t("compareLicense")}
        </Button>
        <Button
          render={<Link href={`/licenses/${id}/edit`} />}
          nativeButton={false}
          size="sm"
          className="h-10 rounded-sm bg-ldb-light px-4 text-sm hover:bg-ldb-hover"
        >
          <LocalIcon name="edit_24px.svg" className="brightness-0 invert" />{" "}
          {t("editLicense")}
        </Button>
      </footer>
    </div>
  );
}
