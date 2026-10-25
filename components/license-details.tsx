// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

type License = {
  id: string;
  spdxId: string;
  shortName: string;
  fullName: string;
  text: string;
  url: string;
  notes: string;
  source: string;
  risk: number | null;
  copyleft: boolean;
  osiApproved: boolean;
  textUpdatable: boolean;
  active: boolean;
};

async function getLicense(id: string) {
  const response = await fetch(`/api/licenses/${id}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load license");
  return ((await response.json()) as { data: License }).data;
}

export function LicenseDetails({ id }: { id: string }) {
  const t = useTranslations("LicenseDetails");
  const query = useQuery({
    queryKey: ["license", id],
    queryFn: () => getLicense(id),
  });
  const license = query.data;
  if (query.isLoading)
    return (
      <main className="min-h-svh bg-license-surface p-8 text-sm text-dashboard-input-text">
        {t("loading")}
      </main>
    );
  if (query.isError || !license)
    return (
      <main className="min-h-svh bg-license-surface p-8 text-sm text-license-error">
        {t("unavailable")}
      </main>
    );

  const status = [
    [t("active"), license.active],
    [t("copyleft"), license.copyleft],
    [t("osiApproved"), license.osiApproved],
  ].filter(([, enabled]) => enabled);
  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-ldb-dark">
      <header className="flex h-12 shrink-0 items-center border-b border-dashboard-border px-4">
        <div>
          <h1 className="text-base font-semibold text-ldb-dark">
            {license.shortName || t("title")}
          </h1>
          <p className="mt-0.5 text-xs text-dashboard-input-text">
            {t("licenseId", { id: license.id })}
          </p>
        </div>
      </header>
      <main className="grid min-h-0 flex-1 md:grid-cols-[minmax(17rem,0.92fr)_minmax(0,1fr)]">
        <section className="min-h-0 overflow-y-auto px-4 py-3">
          <dl className="grid gap-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-dashboard-input-text">
                  {t("shortName")}
                </dt>
                <dd>{license.shortName || "-"}</dd>
              </div>
              <div>
                <dt className="text-xs text-dashboard-input-text">
                  {t("spdxId")}
                </dt>
                <dd>{license.spdxId || "-"}</dd>
              </div>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">
                {t("fullName")}
              </dt>
              <dd>{license.fullName || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">{t("url")}</dt>
              <dd>{license.url || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">
                {t("notes")}
              </dt>
              <dd>{license.notes || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">
                {t("licenseStatus")}
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                {status.length
                  ? status.map(([label]) => (
                      <span
                        key={String(label)}
                        className="rounded-sm bg-dashboard-border px-1 py-0.5 text-xs"
                      >
                        {label}
                      </span>
                    ))
                  : "-"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">{t("risk")}</dt>
              <dd>{license.risk ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">
                {t("obligation")}
              </dt>
              <dd>{t("notAvailable")}</dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">
                {t("acknowledgementText")}
              </dt>
              <dd>{t("notAvailable")}</dd>
            </div>
            <div>
              <dt className="text-xs text-dashboard-input-text">
                {t("otherLicenseName")}
              </dt>
              <dd>{t("notAvailable")}</dd>
            </div>
          </dl>
        </section>
        <section className="flex min-h-0 flex-col border-t border-dashboard-border p-3 md:border-t-0 md:border-l">
          <h2 className="mb-1 text-xs text-dashboard-input-text">
            {t("text")}
          </h2>
          <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap border border-dashboard-border p-2 text-xs leading-tight text-ldb-dark">
            {license.text}
          </pre>
        </section>
      </main>
      <footer className="flex shrink-0 justify-end gap-3 border-t border-dashboard-border bg-white px-4 py-2">
        <Button
          render={<Link href={`/licenses/compare?first=${id}`} />}
          nativeButton={false}
          variant="outline"
          size="sm"
          className="rounded-sm border-ldb-light text-xs text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover"
        >
          {" "}
          {t("compareLicense")}
        </Button>
        <Button
          render={<Link href={`/licenses/${id}/edit`} />}
          nativeButton={false}
          size="sm"
          className="rounded-sm bg-ldb-light text-xs hover:bg-ldb-hover"
        >
          <LocalIcon name="edit_24px.svg" /> {t("editLicense")}
        </Button>
      </footer>
    </div>
  );
}
