// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TwoColumnLayout } from "@/components/ui/two-column-layout";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { LicenseStatus } from "@/components/license-status";
import { getLicense, getLicenses } from "@/lib/licenses-client";
import type { License } from "@/types/licenses";

function LicenseSelector({ onSelect }: { onSelect: () => void }) {
  const t = useTranslations("CompareLicenses");
  return (
    <section className="flex min-h-40 flex-1 flex-col items-center justify-center border border-dashed border-dashboard-border bg-license-surface px-4 py-4 text-center">
      <LocalIcon
        name="licenses_outline.svg"
        size={32}
        className="mb-2 brightness-0 opacity-60"
      />
      <p className="mb-2 text-base text-ldb-dark">{t("selectLicense")}</p>
      <Button
        type="button"
        size="sm"
        onClick={onSelect}
        className="h-10 rounded-sm bg-ldb-light px-4 text-sm hover:bg-ldb-hover"
      >
        {t("addToCompare")}
      </Button>
    </section>
  );
}

function LicensePicker({
  onClose,
  onChoose,
}: {
  onClose: () => void;
  onChoose: (license: License) => void;
}) {
  const t = useTranslations("CompareLicenses");
  const list = useTranslations("LicensesPage");
  const users = useTranslations("UsersPage");
  const baseUrl = useLicenseApiUrl();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const licensesQuery = useQuery({
    queryKey: ["licenses", "picker", debouncedSearch, page],
    queryFn: () =>
      getLicenses(baseUrl, {
        search: debouncedSearch,
        page,
        limit: 20,
        sortOrder: "asc",
      }),
    enabled: search.trim() === debouncedSearch,
  });
  const licenses = licensesQuery.data?.data ?? [];
  const selectedLicense =
    licenses.find((license) => license.id === selectedId) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-picker-title"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (selectedLicense) onChoose(selectedLicense);
        }}
        className="max-h-[calc(100svh-2rem)] w-full max-w-2xl overflow-y-auto rounded-sm border border-dashboard-border bg-white p-8 text-dashboard-ink shadow-xl"
      >
        <header className="flex items-center justify-between">
          <h2
            id="license-picker-title"
            className="text-lg font-semibold text-dashboard-heading"
          >
            {t("searchTitle")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label={t("closePicker")}
            className="-mr-1 text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover"
          >
            <LocalIcon name="close_24px.svg" />
          </Button>
        </header>
        <label className="relative mt-2 block">
          <span className="sr-only">{t("search")}</span>
          <LocalIcon
            name="search_24px.svg"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dashboard-input-text"
          />
          <input
            autoFocus
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
              setSelectedId(null);
            }}
            placeholder={t("searchPlaceholder")}
            className="h-10 w-full rounded border border-dashboard-input-border bg-white pr-3 pl-9 text-sm outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15"
          />
        </label>
        <fieldset className="mt-2 h-56 overflow-y-auto border border-dashboard-border px-2 py-1.5">
          <legend className="sr-only">{t("searchTitle")}</legend>
          {licensesQuery.isError ? (
            <p className="py-4 text-center text-sm text-license-error">
              {t("unavailable")}
            </p>
          ) : licensesQuery.isLoading || search.trim() !== debouncedSearch ? (
            <p className="py-4 text-center text-sm">{list("loading")}</p>
          ) : licenses.length ? (
            licenses.map((license) => {
              const id = `compare-license-${license.id}`;
              return (
                <label
                  key={license.id || license.spdxId}
                  htmlFor={id}
                  className="flex cursor-pointer items-center gap-2 py-1 text-sm text-ldb-dark hover:text-ldb-light"
                >
                  <input
                    id={id}
                    type="checkbox"
                    checked={selectedId === license.id}
                    onChange={() =>
                      setSelectedId((current) =>
                        current === license.id ? null : license.id,
                      )
                    }
                    className="size-4 rounded-sm border-dashboard-border accent-ldb-light"
                  />
                  <span className="truncate">
                    {license.shortName || license.fullName || license.spdxId}
                  </span>
                </label>
              );
            })
          ) : (
            <p className="py-4 text-center text-sm text-dashboard-input-text">
              {search ? t("noSearchResults") : t("noLicenses")}
            </p>
          )}
        </fieldset>
        <div className="mt-2 flex justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              setPage((value) => value - 1);
              setSelectedId(null);
            }}
          >
            {users("previous")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              !licensesQuery.data ||
              page >= licensesQuery.data.pagination.totalPages
            }
            onClick={() => {
              setPage((value) => value + 1);
              setSelectedId(null);
            }}
          >
            {users("next")}
          </Button>
        </div>
        <footer className="mt-3 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="h-10 rounded-sm border-ldb-light px-4 text-sm text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover"
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!selectedLicense}
            className="h-10 rounded-sm bg-ldb-light px-4 text-sm hover:bg-ldb-hover"
          >
            {t("addToCompare")}
          </Button>
        </footer>
      </form>
    </div>
  );
}

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div className="grid gap-1">
      <dt className="text-sm text-dashboard-input-text">{label}</dt>
      <dd className="text-base text-dashboard-ink">
        {value === null || value === undefined || value === "" ? "-" : value}
      </dd>
    </div>
  );
}

function LicenseDetailSheet({ license }: { license: License }) {
  const t = useTranslations("CompareLicenses");
  const types = license.textUpdatable ? [t("textUpdatable")] : [];

  return (
    <article className="min-w-0 py-1">
      <h2 className="mb-3 text-lg font-semibold text-dashboard-heading">
        {license.shortName || license.fullName || license.spdxId}
      </h2>
      <dl className="grid gap-y-3">
        <div className="grid grid-cols-2 gap-3">
          <DetailField label={t("shortName")} value={license.shortName} />
          <DetailField label={t("spdxExpression")} value={license.spdxId} />
        </div>
        <DetailField label={t("fullName")} value={license.fullName} />
        <DetailField label={t("url")} value={license.url} />
        <div className="grid gap-1">
          <dt className="text-sm text-dashboard-input-text">
            {t("licenseStatus")}
          </dt>
          <dd className="flex min-h-3 flex-wrap gap-1">
            <LicenseStatus license={license} />
          </dd>
        </div>
        <DetailField label={t("risk")} value={license.risk} />
        <DetailField label={t("obligations")} value={t("notAvailable")} />
        <div className="grid gap-1">
          <dt className="text-sm text-dashboard-input-text">
            {t("licenseTypes")}
          </dt>
          <dd className="flex min-h-3 flex-wrap gap-1">
            {types.length ? (
              types.map((type) => (
                <span
                  key={type}
                  className="rounded-sm bg-dashboard-border px-1 py-0.5 text-sm text-ldb-dark"
                >
                  {type}
                </span>
              ))
            ) : (
              <span className="text-base">{t("notAvailable")}</span>
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}

export function CompareLicensesPage() {
  const t = useTranslations("CompareLicenses");
  const baseUrl = useLicenseApiUrl();
  const searchParams = useSearchParams();
  const [openSlot, setOpenSlot] = useState<1 | 2 | null>(null);
  const [firstLicense, setFirstLicense] = useState<License | null>(null);
  const [secondLicense, setSecondLicense] = useState<License | null>(null);
  const firstId = firstLicense?.id ?? searchParams.get("first");
  const firstDetailQuery = useQuery({
    queryKey: ["license", firstId, "compare"],
    queryFn: () => getLicense(baseUrl, firstId!),
    enabled: Boolean(firstId),
  });
  const secondDetailQuery = useQuery({
    queryKey: ["license", secondLicense?.id, "compare"],
    queryFn: () => getLicense(baseUrl, secondLicense!.id),
    enabled: Boolean(secondLicense?.id),
  });
  const firstDetail = firstDetailQuery.data ?? firstLicense;
  const secondDetail = secondDetailQuery.data ?? secondLicense;

  function chooseLicense(license: License) {
    if (openSlot === 1) setFirstLicense(license);
    if (openSlot === 2) setSecondLicense(license);
    setOpenSlot(null);
  }

  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 items-center border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
      </header>
      <main className="p-8">
        <TwoColumnLayout
          first={
            firstDetail ? (
              <div>
                <LicenseDetailSheet license={firstDetail} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOpenSlot(1)}
                >
                  {t("changeLicense")}
                </Button>
              </div>
            ) : (
              <LicenseSelector onSelect={() => setOpenSlot(1)} />
            )
          }
          second={
            secondDetail ? (
              <div>
                <LicenseDetailSheet license={secondDetail} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOpenSlot(2)}
                >
                  {t("changeLicense")}
                </Button>
              </div>
            ) : (
              <LicenseSelector onSelect={() => setOpenSlot(2)} />
            )
          }
        />
        {firstDetailQuery.isError || secondDetailQuery.isError ? (
          <p className="mt-3 text-sm text-license-error">{t("unavailable")}</p>
        ) : null}
      </main>
      {openSlot ? (
        <LicensePicker
          onClose={() => setOpenSlot(null)}
          onChoose={chooseLicense}
        />
      ) : null}
    </div>
  );
}
