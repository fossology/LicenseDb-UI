// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TwoColumnLayout } from "@/components/ui/two-column-layout";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { LicenseStatus } from "@/components/license-status";
import { getLicense, getLicensePreviews } from "@/lib/licenses-client";
import type { License, LicensePreview } from "@/types/licenses";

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
  licenses,
  loading,
  error,
}: {
  onClose: () => void;
  onChoose: (id: string) => void;
  licenses: LicensePreview[];
  loading: boolean;
  error: boolean;
}) {
  const t = useTranslations("CompareLicenses");
  const list = useTranslations("LicensesPage");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const term = search.trim().toLocaleLowerCase();
  const filteredLicenses = licenses.filter(
    (license) =>
      license.id.toLocaleLowerCase().includes(term) ||
      license.shortname.toLocaleLowerCase().includes(term),
  );
  const selectedLicense = filteredLicenses.find(
    (license) => license.id === selectedId,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      searchRef.current?.focus();
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="license-picker-title"
      className="m-auto w-(--license-dialog-width) max-w-2xl bg-transparent p-0 backdrop:bg-black/75"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (selectedLicense) {
            dialogRef.current?.close();
            onChoose(selectedLicense.id);
          }
        }}
        className="max-h-(--license-picker-max-height) w-full max-w-2xl overflow-y-auto rounded-sm border border-dashboard-border bg-white p-8 text-dashboard-ink shadow-xl"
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
            onClick={() => dialogRef.current?.close()}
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
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setSelectedId(null);
            }}
            placeholder={t("searchPlaceholder")}
            className="h-10 w-full rounded border border-dashboard-input-border bg-white pr-3 pl-9 text-sm outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15"
          />
        </label>
        <fieldset className="mt-2 h-56 overflow-y-auto border border-dashboard-border px-2 py-1.5">
          <legend className="sr-only">{t("searchTitle")}</legend>
          {loading ? (
            <p className="py-4 text-center text-sm">{list("loading")}</p>
          ) : error ? (
            <p className="py-4 text-center text-sm text-license-error">
              {t("unavailable")}
            </p>
          ) : filteredLicenses.length ? (
            filteredLicenses.map((license) => {
              const id = `compare-license-${license.id}`;
              return (
                <label
                  key={license.id}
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
                    {license.shortname} ({license.id})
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
        <footer className="mt-3 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => dialogRef.current?.close()}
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
    </dialog>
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
        <DetailField
          label={t("obligations")}
          value={license.obligationIds?.join(", ") || t("notAvailable")}
        />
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
  const [selectedFirstId, setFirstId] = useState<string | null>(null);
  const [secondId, setSecondId] = useState<string | null>(null);
  const firstId = selectedFirstId ?? searchParams.get("first");
  const previewQuery = useQuery({
    queryKey: ["licenses", "preview"],
    queryFn: () => getLicensePreviews(baseUrl),
  });
  const firstDetailQuery = useQuery({
    queryKey: ["license", firstId],
    queryFn: () => getLicense(baseUrl, firstId!),
    enabled: Boolean(firstId),
  });
  const secondDetailQuery = useQuery({
    queryKey: ["license", secondId],
    queryFn: () => getLicense(baseUrl, secondId!),
    enabled: Boolean(secondId),
  });
  const firstDetail = firstDetailQuery.data;
  const secondDetail = secondDetailQuery.data;

  function chooseLicense(id: string) {
    if (openSlot === 1) setFirstId(id);
    if (openSlot === 2) setSecondId(id);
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
          licenses={previewQuery.data ?? []}
          loading={previewQuery.isLoading}
          error={previewQuery.isError}
        />
      ) : null}
    </div>
  );
}
