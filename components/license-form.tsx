// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { LocalIcon } from "@/components/ui/local-icon";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  getLicense,
  getObligationPreviews,
  getSimilarLicenses,
  saveLicense,
} from "@/lib/licenses-client";
import {
  getLicenseExternalFields,
  type ExternalRefField,
} from "@/lib/external-ref-config";
import { ApiError } from "@/lib/api";
import type {
  License,
  ObligationPreview,
  SimilarLicense,
} from "@/types/licenses";

class InvalidExternalIntegerError extends Error {
  constructor(readonly fieldLabel: string) {
    super("Invalid external reference integer.");
  }
}

function SimilarLicenses({
  matches,
  status,
  hasError,
}: {
  matches: { license: SimilarLicense; score: number }[];
  status: string | null;
  hasError: boolean;
}) {
  const t = useTranslations("LicenseForm");
  return (
    <aside className="grid min-w-0 grid-cols-1 content-start gap-1.5 text-sm text-license-ink-green">
      <span className="font-semibold text-ldb-dark">
        {t("similarLicenses")}
      </span>
      {matches.map(({ license, score }) => {
        const displayName = license.shortname
          ? `${license.shortname} (${license.id})`
          : license.id;
        return (
          <div
            key={license.id}
            className={`grid min-w-0 grid-cols-1 gap-1 rounded-sm border px-2 py-1.5 ${score >= 85 ? "border-license-risk-green bg-license-success-soft" : "border-license-risk-orange bg-license-warning-soft"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium" title={displayName}>
                  {displayName}
                </p>
              </div>
              <span className="relative grid size-12 shrink-0 place-items-center text-xs text-dashboard-ink">
                <svg
                  viewBox="0 0 36 36"
                  className="absolute inset-0 size-full -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke="var(--color-dashboard-border)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke={
                      score >= 85
                        ? "var(--color-license-risk-green)"
                        : "var(--color-license-risk-orange)"
                    }
                    strokeWidth="5"
                    strokeDasharray={`${score} ${100 - score}`}
                  />
                </svg>
                <span>{score}%</span>
              </span>
            </div>
            <span
              className={`w-fit rounded-sm px-1 py-0.5 text-sm font-semibold ${score >= 85 ? "bg-license-risk-green text-white" : "bg-license-risk-yellow text-license-ink-warning"}`}
            >
              {score >= 85 ? t("strongMatch") : t("partialMatch")}
            </span>
          </div>
        );
      })}
      {status ? (
        <p
          role="status"
          className={
            hasError ? "text-license-error" : "text-dashboard-input-text"
          }
        >
          {status}
        </p>
      ) : null}
    </aside>
  );
}

function LicenseFields({
  license,
  disabled,
  obligations,
  obligationsLoading,
  obligationsError,
  externalFields,
}: {
  license?: License;
  disabled: boolean;
  obligations: ObligationPreview[];
  obligationsLoading: boolean;
  obligationsError: boolean;
  externalFields: ExternalRefField[];
}) {
  const t = useTranslations("LicenseForm");
  const baseUrl = useLicenseApiUrl();
  const [licenseText, setLicenseText] = useState(license?.text ?? "");
  const [selectedObligations, setSelectedObligations] = useState(
    license?.obligationIds ?? [],
  );
  const [copyStatus, setCopyStatus] = useState<"copied" | "error" | null>(null);
  async function copyLicenseId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }
  const searchText = useDebouncedValue(licenseText, 500);
  const similarityQuery = useQuery({
    queryKey: ["license-similarity", searchText],
    queryFn: ({ signal }) => getSimilarLicenses(baseUrl, searchText, signal),
    enabled: searchText === licenseText && searchText.trim().length >= 80,
  });
  const similarLicenses =
    (searchText === licenseText ? similarityQuery.data : [])
      ?.map((candidate) => ({
        license: candidate,
        score: Math.round(candidate.similarity * 100),
      }))
      .filter(
        ({ license: candidate, score }) =>
          candidate.id !== license?.id && score >= 70,
      )
      .sort((first, second) => second.score - first.score)
      .slice(0, 2) ?? [];
  const hasEnoughText = licenseText.trim().length >= 80;
  const similarityError = searchText === licenseText && similarityQuery.isError;
  const similarityStatus = !hasEnoughText
    ? t("similarityPrompt", { min: 80 })
    : searchText !== licenseText || similarityQuery.isFetching
      ? t("similarityChecking")
      : similarityError
        ? t("similarityError")
        : similarityQuery.isSuccess && !similarLicenses.length
          ? t("noSimilarLicenses")
          : null;
  const controlClassName =
    "w-full min-w-0 rounded border border-dashboard-input-border bg-white px-3 text-sm font-normal text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 disabled:bg-dashboard-border";
  const inputClassName = `h-10 ${controlClassName}`;
  const labelClassName =
    "grid min-w-0 content-start gap-2 text-sm font-medium text-dashboard-ink";
  const required = (
    <span aria-hidden="true" className="ml-0.5 text-license-error">
      *
    </span>
  );

  return (
    <div className="grid min-w-0 gap-x-3 gap-y-4 md:grid-cols-(--license-form-columns)">
      <div className="grid min-w-0 content-start gap-x-3 gap-y-4 md:grid-cols-2">
        {license ? (
          <div className={`${labelClassName} md:col-span-2`}>
            <label htmlFor="license-id">{t("licenseId")}</label>
            <div className="flex min-w-0 items-center gap-2">
              <input
                id="license-id"
                value={license.id}
                readOnly
                className={inputClassName}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={disabled}
                aria-label={t("copyLicenseId")}
                title={t("copyLicenseId")}
                onClick={() => copyLicenseId(license.id)}
              >
                <LocalIcon name="copy_24px.svg" />
              </Button>
            </div>
            {copyStatus ? (
              <p
                role={copyStatus === "error" ? "alert" : "status"}
                className={
                  copyStatus === "error"
                    ? "text-license-error"
                    : "text-dashboard-input-text"
                }
              >
                {t(
                  copyStatus === "error"
                    ? "licenseIdCopyError"
                    : "licenseIdCopied",
                )}
              </p>
            ) : null}
          </div>
        ) : null}
        <label className={labelClassName}>
          <span>
            {t("shortName")}
            {required}
          </span>
          <input
            required
            name="shortname"
            placeholder={t("shortNamePlaceholder")}
            defaultValue={license?.shortName}
            disabled={disabled}
            className={inputClassName}
          />
        </label>
        <label className={labelClassName}>
          <span>
            {t("spdxId")}
            {required}
          </span>
          <input
            required
            name="spdx_id"
            placeholder={t("spdxIdPlaceholder")}
            defaultValue={license?.spdxId}
            disabled={disabled}
            className={inputClassName}
          />
        </label>
        <label className={`${labelClassName} md:col-span-2`}>
          <span>
            {t("fullName")}
            {required}
          </span>
          <input
            required
            name="fullname"
            placeholder={t("fullNamePlaceholder")}
            defaultValue={license?.fullName}
            disabled={disabled}
            className={inputClassName}
          />
        </label>
        <label className={`${labelClassName} md:col-span-2`}>
          {t("url")}
          <input
            name="url"
            type="url"
            placeholder={t("urlPlaceholder")}
            defaultValue={license?.url}
            disabled={disabled}
            className={inputClassName}
          />
        </label>
        <label className={`${labelClassName} md:col-span-2`}>
          {t("notes")}
          <input
            name="notes"
            placeholder={t("notesPlaceholder")}
            defaultValue={license?.notes}
            disabled={disabled}
            className={inputClassName}
          />
        </label>
        <label className={`${labelClassName} md:col-span-2`}>
          {t("source")}
          <input
            name="source"
            defaultValue={license?.source}
            disabled={disabled}
            className={inputClassName}
          />
        </label>
        <fieldset className="grid min-w-0 gap-2 text-sm text-dashboard-ink md:col-span-2">
          <legend className="mb-1 font-medium">{t("licenseStatus")}</legend>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="active"
                defaultChecked={license?.active ?? true}
                disabled={disabled}
                className="size-4 accent-ldb-light"
              />
              {t("active")}
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="copyleft"
                defaultChecked={license?.copyleft}
                disabled={disabled}
                className="size-4 accent-ldb-light"
              />
              {t("copyleft")}
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="OSIapproved"
                defaultChecked={license?.osiApproved}
                disabled={disabled}
                className="size-4 accent-ldb-light"
              />
              {t("osiApproved")}
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="text_updatable"
                defaultChecked={license?.textUpdatable}
                disabled={disabled}
                className="size-4 accent-ldb-light"
              />
              {t("textUpdatable")}
            </label>
          </div>
        </fieldset>
        <label className={`${labelClassName} md:col-span-2`}>
          <span>
            {t("risk")}
            {required}
          </span>
          <select
            required
            name="risk"
            defaultValue={license?.risk ?? ""}
            disabled={disabled}
            className={`${inputClassName} appearance-auto`}
          >
            <option value="" disabled>
              {t("select")}
            </option>
            <option value="0">0</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
          </select>
        </label>
        <label className={`${labelClassName} md:col-span-2`}>
          {t("obligations")}
          <select
            multiple
            name="obligations"
            disabled={disabled || obligationsLoading || obligationsError}
            value={selectedObligations}
            onChange={(event) =>
              setSelectedObligations(
                Array.from(
                  event.currentTarget.selectedOptions,
                  (option) => option.value,
                ),
              )
            }
            className={`h-24 ${controlClassName} appearance-auto`}
          >
            {obligations.map((obligation) => (
              <option key={obligation.id} value={obligation.id}>
                {obligation.type}: {obligation.topic} ({obligation.id})
              </option>
            ))}
          </select>
          <span className="text-dashboard-input-text">
            {t("obligationsHelp")}
          </span>
          {obligationsLoading ? <span>{t("obligationsLoading")}</span> : null}
          {obligationsError ? (
            <span role="alert" className="text-license-error">
              {t("obligationsError")}
            </span>
          ) : null}
        </label>
        {externalFields.map((field) => (
          <label key={field.name} className={`${labelClassName} md:col-span-2`}>
            {field.label}
            {field.componentType === "checkbox" ? (
              <input
                type="checkbox"
                name={`external_ref.${field.name}`}
                defaultChecked={license?.externalRef[field.name] === true}
                disabled={disabled}
                className="size-4 accent-ldb-light"
              />
            ) : field.componentType === "textarea" ? (
              <textarea
                name={`external_ref.${field.name}`}
                defaultValue={String(license?.externalRef[field.name] ?? "")}
                disabled={disabled}
                className={`h-24 resize-y py-2 ${controlClassName}`}
              />
            ) : (
              <input
                type={field.type === "int" ? "number" : "text"}
                step={field.type === "int" ? 1 : undefined}
                name={`external_ref.${field.name}`}
                defaultValue={String(license?.externalRef[field.name] ?? "")}
                disabled={disabled}
                className={inputClassName}
              />
            )}
          </label>
        ))}
      </div>
      <div className="grid min-w-0 content-start gap-y-4">
        <label className="grid min-w-0 grid-rows-(--license-text-rows) gap-2 text-sm font-medium text-dashboard-ink">
          <span>
            {t("text")}
            {required}
          </span>
          <textarea
            required
            name="text"
            placeholder={t("textPlaceholder")}
            value={licenseText}
            onChange={(event) => {
              event.currentTarget.setCustomValidity(
                event.currentTarget.value.trim() ? "" : t("textRequired"),
              );
              setLicenseText(event.currentTarget.value);
            }}
            disabled={disabled}
            className="h-56 w-full min-w-0 resize-none rounded border border-dashboard-input-border bg-white p-3 text-sm font-normal text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 disabled:bg-dashboard-border md:h-(--license-text-height)"
          />
        </label>
        <SimilarLicenses
          matches={similarLicenses}
          status={similarityStatus}
          hasError={Boolean(similarityError)}
        />
      </div>
    </div>
  );
}

function licensePayload(
  values: FormData,
  fields: ExternalRefField[],
  obligations: ObligationPreview[] | undefined,
  license?: License,
) {
  const text = String(values.get("text") ?? "");
  const externalRef: License["externalRef"] = {};
  for (const field of fields) {
    const name = `external_ref.${field.name}`;
    let value: string | number | boolean | null;
    if (field.type === "boolean") value = values.has(name);
    else if (field.type === "int") {
      const input = String(values.get(name) ?? "").trim();
      const number = input === "" ? null : Number(input);
      if (number !== null && !Number.isSafeInteger(number))
        throw new InvalidExternalIntegerError(field.label);
      value = number;
    } else value = String(values.get(name) ?? "");
    const previous = license?.externalRef?.[field.name];
    if (
      !license ||
      (value !== previous &&
        !(
          previous == null &&
          (value === "" || value === false || value === null)
        ))
    )
      externalRef[field.name] = value;
  }
  const visibleIds = new Set(obligations?.map((item) => item.id));
  return {
    spdx_id: String(values.get("spdx_id") ?? "").trim(),
    shortname: String(values.get("shortname") ?? "").trim(),
    fullname: String(values.get("fullname") ?? "").trim(),
    text:
      license && text === license.text.replace(/\r\n?/g, "\n")
        ? license.text
        : text,
    risk: Number(values.get("risk")),
    url: String(values.get("url") ?? "").trim(),
    notes: String(values.get("notes") ?? "").trim(),
    OSIapproved: values.has("OSIapproved"),
    copyleft: values.has("copyleft"),
    active: values.has("active"),
    text_updatable: values.has("text_updatable"),
    source: String(values.get("source") ?? "").trim(),
    external_ref: externalRef,
    ...(obligations
      ? {
          obligation_ids: [
            ...values.getAll("obligations").map(String),
            ...(license?.obligationIds ?? []).filter(
              (id) => !visibleIds.has(id),
            ),
          ],
        }
      : {}),
  };
}

export function LicenseForm({ id }: { id?: string }) {
  const t = useTranslations("LicenseForm");
  const router = useRouter();
  const queryClient = useQueryClient();
  const baseUrl = useLicenseApiUrl();
  const licenseQuery = useQuery({
    queryKey: ["license", id],
    queryFn: () => getLicense(baseUrl, id!),
    enabled: Boolean(id),
  });
  const obligationsQuery = useQuery({
    queryKey: ["obligations", "preview"],
    queryFn: () => getObligationPreviews(baseUrl),
  });
  const externalFieldsQuery = useQuery({
    queryKey: ["external-ref", "license"],
    queryFn: getLicenseExternalFields,
  });
  const mutation = useMutation({
    mutationFn: async (values: FormData) => {
      if (externalFieldsQuery.isError || !externalFieldsQuery.data)
        throw new Error("External reference configuration is unavailable.");
      await saveLicense(
        baseUrl,
        id,
        licensePayload(
          values,
          externalFieldsQuery.data,
          obligationsQuery.isError || obligationsQuery.isLoading
            ? undefined
            : obligationsQuery.data,
          licenseQuery.data,
        ),
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["licenses"] }),
        ...(id
          ? [queryClient.invalidateQueries({ queryKey: ["license", id] })]
          : []),
      ]);
      router.push("/licenses");
    },
  });

  if (licenseQuery.isLoading)
    return (
      <main className="min-h-svh bg-license-surface p-8 text-sm text-dashboard-input-text">
        {t("loading")}
      </main>
    );
  if (licenseQuery.isError)
    return (
      <main className="min-h-svh bg-license-surface p-8 text-sm text-license-error">
        {t("unavailable")}
      </main>
    );

  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 shrink-0 items-center border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <div>
          <h1 className="text-2xl font-semibold text-dashboard-heading">
            {id
              ? licenseQuery.data?.shortName || t("editTitle")
              : t("addTitle")}
          </h1>
          {id ? (
            <p className="mt-0.5 text-sm text-dashboard-input-text">
              <Link href="/licenses" className="text-ldb-light hover:underline">
                {t("licenseList")}
              </Link>{" "}
              / {licenseQuery.data?.shortName}
            </p>
          ) : null}
        </div>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const text = event.currentTarget.elements.namedItem("text");
          if (text instanceof HTMLTextAreaElement && !text.value.trim()) {
            text.setCustomValidity(t("textRequired"));
            text.reportValidity();
            return;
          }
          mutation.mutate(new FormData(event.currentTarget));
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-8">
          {externalFieldsQuery.isError ? (
            <p role="alert" className="mb-4 text-license-error">
              {t("externalFieldsError")}
            </p>
          ) : null}
          <LicenseFields
            key={licenseQuery.data?.id ?? "new"}
            license={licenseQuery.data}
            disabled={mutation.isPending}
            obligations={obligationsQuery.data ?? []}
            obligationsLoading={obligationsQuery.isLoading}
            obligationsError={obligationsQuery.isError}
            externalFields={externalFieldsQuery.data ?? []}
          />
        </div>
        <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-dashboard-border bg-white px-8 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutation.isPending}
            onClick={() => router.push("/licenses")}
            className="h-10 min-w-36 rounded-sm border-ldb-light px-4 text-sm text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover"
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={
              mutation.isPending ||
              externalFieldsQuery.isError ||
              !externalFieldsQuery.data
            }
            className="h-10 min-w-36 rounded-sm bg-ldb-light px-4 text-sm hover:bg-ldb-hover"
          >
            {mutation.isPending ? (
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
            ) : null}{" "}
            {id ? t("update") : t("save")}
          </Button>
        </footer>
      </form>
      {mutation.isError ? (
        <div
          role="alert"
          className="fixed top-4 right-4 z-50 flex max-w-md items-start gap-4 rounded-sm border border-license-error bg-white p-4 text-sm text-license-error shadow-xl"
        >
          <p>
            {mutation.error instanceof ApiError && mutation.error.backendMessage
              ? mutation.error.backendMessage
              : mutation.error instanceof InvalidExternalIntegerError
                ? t("invalidExternalInteger", {
                    field: mutation.error.fieldLabel,
                  })
                : t("saveError")}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("dismissError")}
            onClick={() => mutation.reset()}
          >
            <LocalIcon name="close_24px.svg" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
