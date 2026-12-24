// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TwoColumnLayout } from "@/components/ui/two-column-layout";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { DiffViewer, type FieldChange } from "@/components/diff-viewer";
import { getLicense, getLicensePreviews } from "@/lib/licenses-client";
import { getLicenseExternalFields } from "@/lib/external-ref-config";
import type {
  License,
  LicenseFormDraft,
  LicensePreview,
} from "@/types/licenses";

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

export function CompareLicensesPage() {
  const t = useTranslations("CompareLicenses");
  const details = useTranslations("LicenseDetails");
  const list = useTranslations("LicensesPage");
  const baseUrl = useLicenseApiUrl();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [openSlot, setOpenSlot] = useState<1 | 2 | null>(null);
  const [selectedFirstId, setFirstId] = useState<string | null>(null);
  const [selectedSecondId, setSecondId] = useState<string | null>(null);
  const draftId = searchParams.get("draft");
  const draft = draftId
    ? queryClient.getQueryData<LicenseFormDraft>([
        "license-form-draft",
        draftId,
      ])
    : undefined;
  const showDraft = Boolean(draftId && !selectedFirstId);
  const firstId = showDraft
    ? null
    : (selectedFirstId ?? searchParams.get("first"));
  const secondId = selectedSecondId ?? searchParams.get("second");
  const values =
    draft?.externalFields && draft.externalRef ? draft.values : undefined;
  const risk = values?.get("risk");
  const draftLicense: License | undefined =
    values && draft
      ? {
          id: draftId === "new" ? "" : (draftId ?? ""),
          shortName: String(values.get("shortname") ?? ""),
          spdxId: String(values.get("spdx_id") ?? ""),
          fullName: String(values.get("fullname") ?? ""),
          text: String(values.get("text") ?? ""),
          url: String(values.get("url") ?? ""),
          notes: String(values.get("notes") ?? ""),
          source: String(values.get("source") ?? ""),
          risk: risk ? Number(risk) : null,
          copyleft: values.has("copyleft"),
          osiApproved: values.has("OSIapproved"),
          active: values.has("active"),
          textUpdatable: values.has("text_updatable"),
          obligationIds: draft.obligationIds,
          externalRef: draft.externalRef,
          createdBy: draft.createdBy,
          addDate: draft.addDate,
        }
      : undefined;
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
  const firstDetail = showDraft ? draftLicense : firstDetailQuery.data;
  const secondDetail = secondDetailQuery.data;
  const externalFieldsQuery = useQuery({
    queryKey: ["external-ref", "license"],
    queryFn: getLicenseExternalFields,
    enabled: Boolean(firstDetail && secondDetail),
  });
  const bool = (value: boolean) => list(value ? "yes" : "no");
  const externalValue = (
    value: string | number | boolean | null | undefined,
  ) =>
    value === undefined
      ? t("notAvailable")
      : typeof value === "string"
        ? `"${value}"`
        : typeof value === "boolean"
          ? bool(value)
          : value;
  const fields: FieldChange[] =
    firstDetail && secondDetail
      ? [
          {
            fieldName: t("shortName"),
            fieldValueOld: firstDetail.shortName,
            fieldValueNew: secondDetail.shortName,
          },
          {
            fieldName: t("spdxExpression"),
            fieldValueOld: firstDetail.spdxId,
            fieldValueNew: secondDetail.spdxId,
          },
          {
            fieldName: t("fullName"),
            fieldValueOld: firstDetail.fullName,
            fieldValueNew: secondDetail.fullName,
          },
          {
            fieldName: t("url"),
            fieldValueOld: firstDetail.url,
            fieldValueNew: secondDetail.url,
          },
          {
            fieldName: t("text"),
            fieldValueOld: firstDetail.text,
            fieldValueNew: secondDetail.text,
          },
          {
            fieldName: details("active"),
            fieldValueOld: bool(firstDetail.active),
            fieldValueNew: bool(secondDetail.active),
          },
          {
            fieldName: details("copyleft"),
            fieldValueOld: bool(firstDetail.copyleft),
            fieldValueNew: bool(secondDetail.copyleft),
          },
          {
            fieldName: details("osiApproved"),
            fieldValueOld: bool(firstDetail.osiApproved),
            fieldValueNew: bool(secondDetail.osiApproved),
          },
          {
            fieldName: t("risk"),
            fieldValueOld: firstDetail.risk ?? t("notAvailable"),
            fieldValueNew: secondDetail.risk ?? t("notAvailable"),
          },
          {
            fieldName: t("obligations"),
            fieldValueOld: [...firstDetail.obligationIds].sort().join("\n"),
            fieldValueNew: [...secondDetail.obligationIds].sort().join("\n"),
          },
          {
            fieldName: t("textUpdatable"),
            fieldValueOld: bool(firstDetail.textUpdatable),
            fieldValueNew: bool(secondDetail.textUpdatable),
          },
          {
            fieldName: details("notes"),
            fieldValueOld: firstDetail.notes,
            fieldValueNew: secondDetail.notes,
          },
          {
            fieldName: details("source"),
            fieldValueOld: firstDetail.source,
            fieldValueNew: secondDetail.source,
          },
          {
            fieldName: t("createdBy"),
            fieldValueOld: firstDetail.createdBy ?? t("notAvailable"),
            fieldValueNew: secondDetail.createdBy ?? t("notAvailable"),
          },
          {
            fieldName: t("addDate"),
            fieldValueOld: firstDetail.addDate ?? t("notAvailable"),
            fieldValueNew: secondDetail.addDate ?? t("notAvailable"),
          },
        ]
      : [];
  if (firstDetail && secondDetail) {
    const configuredFields =
      externalFieldsQuery.data ?? draft?.externalFields ?? [];
    const keys = new Set([
      ...configuredFields.map((field) => field.name),
      ...Object.keys(firstDetail.externalRef),
      ...Object.keys(secondDetail.externalRef),
      ...(showDraft
        ? (draft?.externalFields.map((field) => field.name) ?? [])
        : []),
    ]);
    for (const key of Array.from(keys).sort()) {
      const field = configuredFields.find((item) => item.name === key);
      const draftField = showDraft
        ? draft?.externalFields.find((item) => item.name === key)
        : undefined;
      let firstValue = firstDetail.externalRef[key];
      if (draftField && values) {
        const name = `external_ref.${key}`;
        if (draftField.type === "boolean") firstValue = values.has(name);
        else {
          const input = String(values.get(name) ?? "");
          const number = Number(input);
          firstValue =
            draftField.type === "int" &&
            input.trim() &&
            Number.isSafeInteger(number)
              ? number
              : input;
        }
      }
      const secondValue = secondDetail.externalRef[key];
      fields.push({
        fieldName: t("externalReferenceField", { field: field?.label ?? key }),
        fieldValueOld: externalValue(firstValue),
        fieldValueNew: externalValue(secondValue),
      });
    }
  }
  const hasDifferences = fields.some(
    (field) => field.fieldValueOld !== field.fieldValueNew,
  );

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
                <p className="text-sm font-medium text-dashboard-input-text">
                  {t("firstLicense")}
                </p>
                {showDraft ? (
                  <p className="text-sm font-medium text-dashboard-input-text">
                    {t("unsavedDraft")}
                  </p>
                ) : null}
                <h2 className="mb-3 text-lg font-semibold text-dashboard-heading">
                  {firstDetail.shortName ||
                    firstDetail.fullName ||
                    firstDetail.spdxId}
                </h2>
                {firstDetail.id ? (
                  <p className="mb-3 break-all text-sm text-dashboard-input-text">
                    {details("licenseId", { id: firstDetail.id })}
                  </p>
                ) : null}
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
                <p className="text-sm font-medium text-dashboard-input-text">
                  {t("secondLicense")}
                </p>
                <h2 className="mb-3 text-lg font-semibold text-dashboard-heading">
                  {secondDetail.shortName ||
                    secondDetail.fullName ||
                    secondDetail.spdxId}
                </h2>
                <p className="mb-3 break-all text-sm text-dashboard-input-text">
                  {details("licenseId", { id: secondDetail.id })}
                </p>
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
        {firstDetail && secondDetail ? (
          <section className="mt-6" aria-labelledby="license-differences-title">
            <h2
              id="license-differences-title"
              className="text-lg font-semibold text-dashboard-heading"
            >
              {t("differences")}
            </h2>
            {externalFieldsQuery.isLoading ? (
              <p className="mt-2 text-sm text-dashboard-input-text">
                {t("externalFieldsLoading")}
              </p>
            ) : null}
            {externalFieldsQuery.isError ? (
              <p role="alert" className="mt-2 text-sm text-license-error">
                {details("externalFieldsError")}
              </p>
            ) : null}
            {!hasDifferences &&
            !externalFieldsQuery.isLoading &&
            !externalFieldsQuery.isError ? (
              <p className="mt-3 text-sm text-dashboard-input-text">
                {t("noDifferences")}
              </p>
            ) : null}
            <DiffViewer
              changes={fields}
              oldLabel={t("firstLicense")}
              newLabel={t("secondLicense")}
            />
          </section>
        ) : null}
        {firstDetailQuery.isError || secondDetailQuery.isError ? (
          <p className="mt-3 text-sm text-license-error">{t("unavailable")}</p>
        ) : null}
        {showDraft && !draftLicense ? (
          <p role="alert" className="mt-3 text-sm text-license-error">
            {t("draftUnavailable")}
          </p>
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
