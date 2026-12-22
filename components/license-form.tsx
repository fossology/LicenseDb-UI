// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  getLicense,
  getSimilarLicenses,
  saveLicense,
} from "@/lib/licenses-client";
import type { License, SimilarLicense } from "@/types/licenses";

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
    <aside className="grid content-start gap-1.5 text-sm text-license-ink-green md:col-start-3 md:row-start-7">
      <span className="font-semibold text-ldb-dark">
        {t("similarLicenses")}
      </span>
      {matches.map(({ license, score }) => (
        <div
          key={license.id}
          className={`grid gap-1 rounded-sm border px-2 py-1.5 ${score >= 85 ? "border-license-risk-green bg-license-success-soft" : "border-license-risk-orange bg-license-warning-soft"}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-medium">
                {license.shortname || license.id}
              </p>
            </div>
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${score >= 85 ? "border-license-risk-green text-license-ink-green" : "border-license-risk-orange text-license-ink-warning"}`}
            >
              {score}%
            </span>
          </div>
          <span
            className={`w-fit rounded-sm px-1 py-0.5 text-sm font-semibold ${score >= 85 ? "bg-license-risk-green text-white" : "bg-license-risk-yellow text-license-ink-warning"}`}
          >
            {score >= 85 ? t("strongMatch") : t("partialMatch")}
          </span>
        </div>
      ))}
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
}: {
  license?: License;
  disabled: boolean;
}) {
  const t = useTranslations("LicenseForm");
  const details = useTranslations("LicenseDetails");
  const baseUrl = useLicenseApiUrl();
  const [licenseText, setLicenseText] = useState(license?.text ?? "");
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
  const inputClassName =
    "h-10 w-full min-w-0 rounded border border-dashboard-input-border bg-white px-3 text-sm font-normal text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 disabled:bg-dashboard-border";
  const labelClassName =
    "grid min-w-0 content-start gap-2 text-sm font-medium text-dashboard-ink";
  const required = (
    <span aria-hidden="true" className="ml-0.5 text-license-error">
      *
    </span>
  );

  return (
    <div className="grid gap-x-3 gap-y-4 md:grid-cols-(--license-form-columns)">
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
      <label className="grid min-w-0 grid-rows-(--license-text-rows) gap-2 text-sm font-medium text-dashboard-ink md:row-span-6">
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
          className="h-56 w-full resize-none rounded border border-dashboard-input-border bg-white p-3 text-sm font-normal text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 disabled:bg-dashboard-border md:h-full"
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
      <fieldset className="grid gap-2 text-sm text-dashboard-ink md:col-span-2">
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
          name="obligations"
          disabled
          defaultValue=""
          className={`${inputClassName} appearance-auto`}
        >
          <option value="">{details("notAvailable")}</option>
        </select>
      </label>
      <SimilarLicenses
        matches={similarLicenses}
        status={similarityStatus}
        hasError={Boolean(similarityError)}
      />
      <label className={`${labelClassName} md:col-span-2`}>
        {t("acknowledgementText")}
        <textarea
          name="acknowledgement"
          placeholder={details("notAvailable")}
          disabled
          className="h-10 w-full resize-none rounded border border-dashboard-input-border bg-white px-3 py-2 text-sm font-normal text-dashboard-ink outline-none placeholder:text-dashboard-input-text focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 disabled:bg-dashboard-border"
        />
      </label>
    </div>
  );
}

function licensePayload(form: HTMLFormElement, license?: License) {
  const values = new FormData(form);
  const text = String(values.get("text") ?? "");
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
  const mutation = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      await saveLicense(baseUrl, id, licensePayload(form, licenseQuery.data));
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
          mutation.mutate(event.currentTarget);
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-8">
          <LicenseFields
            key={licenseQuery.data?.id ?? "new"}
            license={licenseQuery.data}
            disabled={mutation.isPending}
          />
        </div>
        <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-dashboard-border bg-white px-8 py-3">
          {mutation.isError ? (
            <p role="alert" className="mr-auto text-sm text-license-error">
              {t("saveError")}
            </p>
          ) : null}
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
            disabled={mutation.isPending}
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
    </div>
  );
}
