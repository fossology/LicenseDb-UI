// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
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

type SimilarLicense = {
  id: string;
  shortname: string | null;
  similarity: number;
};

async function getSimilarLicenses(text: string, signal: AbortSignal) {
  const response = await fetch("/api/licenses/similarity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("Unable to find similar licenses");
  return ((await response.json()) as { data: SimilarLicense[] }).data;
}

function SimilarLicenses({
  matches,
}: {
  matches: { license: SimilarLicense; score: number }[];
}) {
  const t = useTranslations("LicenseForm");
  return (
    <aside className="grid gap-1.5 text-xs text-license-ink-green md:col-start-3 md:row-start-7">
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
              className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold ${score >= 85 ? "border-license-risk-green text-license-ink-green" : "border-license-risk-orange text-license-ink-warning"}`}
            >
              {score}%
            </span>
          </div>
          <span
            className={`w-fit rounded-sm px-1 py-0.5 text-xs font-semibold ${score >= 85 ? "bg-license-risk-green text-license-ink-green" : "bg-license-risk-yellow text-license-ink-warning"}`}
          >
            {score >= 85 ? t("strongMatch") : t("partialMatch")}
          </span>
        </div>
      ))}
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
  const [licenseText, setLicenseText] = useState(license?.text ?? "");
  const [searchText, setSearchText] = useState(licenseText);
  useEffect(() => {
    const timer = setTimeout(() => setSearchText(licenseText), 500);
    return () => clearTimeout(timer);
  }, [licenseText]);
  const similarityQuery = useQuery({
    queryKey: ["license-similarity", searchText],
    queryFn: ({ signal }) => getSimilarLicenses(searchText, signal),
    enabled: searchText === licenseText && searchText.trim().length >= 80,
  });
  const similarLicenses = (
    searchText === licenseText ? similarityQuery.data : []
  )
    ?.map((candidate) => ({
      license: candidate,
      score: Math.round(candidate.similarity * 100),
    }))
    .filter(
      ({ license: candidate, score }) =>
        candidate.id !== license?.id && score >= 70,
    )
    .sort((first, second) => second.score - first.score)
    .slice(0, 2);
  const inputClassName =
    "h-8 w-full rounded-sm border border-dashboard-border bg-white px-2 text-xs font-normal text-ldb-dark outline-none placeholder:text-dashboard-input-text focus:border-ldb-light focus:ring-1 focus:ring-ldb-light/25 disabled:bg-dashboard-border";
  const labelClassName =
    "grid gap-1 text-xs font-medium leading-none text-ldb-dark";
  const required = (
    <span aria-hidden="true" className="ml-0.5 text-license-error">
      *
    </span>
  );

  return (
    <div className="grid gap-x-3 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(16rem,1.48fr)]">
      <label className={labelClassName}>
        {t("shortName")}
        {required}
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
        {t("spdxId")}
        {required}
        <input
          required
          name="spdx_id"
          placeholder={t("spdxIdPlaceholder")}
          defaultValue={license?.spdxId}
          disabled={disabled}
          className={inputClassName}
        />
      </label>
      <label className={`${labelClassName} md:row-span-5`}>
        {t("text")}
        {required}
        <textarea
          required
          name="text"
          placeholder={t("textPlaceholder")}
          value={licenseText}
          onChange={(event) => setLicenseText(event.target.value)}
          disabled={disabled}
          className="h-56 w-full resize-none rounded-sm border border-dashboard-border bg-white p-2 text-xs font-normal text-ldb-dark outline-none placeholder:text-dashboard-input-text focus:border-ldb-light focus:ring-1 focus:ring-ldb-light/25 disabled:bg-dashboard-border"
        />
      </label>
      <label className={`${labelClassName} md:col-span-2`}>
        {t("fullName")}
        {required}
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
      <fieldset className="grid gap-2 text-xs text-ldb-dark md:col-span-2">
        <legend className="mb-1 font-medium">{t("licenseStatus")}</legend>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-1">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              name="active"
              defaultChecked={license?.active ?? true}
              disabled={disabled}
              className="size-3 accent-ldb-light"
            />
            {t("active")}
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              name="copyleft"
              defaultChecked={license?.copyleft}
              disabled={disabled}
              className="size-3 accent-ldb-light"
            />
            {t("copyleft")}
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              name="OSIapproved"
              defaultChecked={license?.osiApproved}
              disabled={disabled}
              className="size-3 accent-ldb-light"
            />
            {t("osiApproved")}
          </label>
        </div>
      </fieldset>
      <label className={`${labelClassName} md:col-span-2`}>
        {t("risk")}
        {required}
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
      {similarLicenses?.length ? (
        <SimilarLicenses matches={similarLicenses} />
      ) : null}
      {searchText === licenseText && similarityQuery.isError ? (
        <p role="status" className="text-xs text-license-error md:col-start-3">
          {t("similarityError")}
        </p>
      ) : null}
      {searchText === licenseText &&
      searchText.trim().length >= 80 &&
      similarityQuery.isSuccess &&
      !similarLicenses?.length ? (
        <aside
          role="status"
          className="flex items-center gap-1.5 border border-license-warning-soft bg-license-warning-soft px-2 py-1.5 text-xs text-license-risk-orange md:col-start-3 md:row-start-7"
        >
          <LocalIcon
            name="alert_warning_outline.svg"
            className="size-3 shrink-0"
          />
          {t("noSimilarLicenses")}
        </aside>
      ) : null}
      <label className={`${labelClassName} md:col-span-2`}>
        {t("acknowledgementText")}
        <textarea
          name="acknowledgement"
          placeholder={details("notAvailable")}
          disabled
          className="h-8 w-full resize-none rounded-sm border border-dashboard-border bg-white px-2 py-1 text-xs font-normal text-ldb-dark outline-none placeholder:text-dashboard-input-text focus:border-ldb-light focus:ring-1 focus:ring-ldb-light/25 disabled:bg-dashboard-border"
        />
      </label>
    </div>
  );
}

function licensePayload(form: HTMLFormElement) {
  const values = new FormData(form);
  return {
    spdx_id: String(values.get("spdx_id") ?? "").trim(),
    shortname: String(values.get("shortname") ?? "").trim(),
    fullname: String(values.get("fullname") ?? "").trim(),
    text: String(values.get("text") ?? "").trim(),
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
  const licenseQuery = useQuery({
    queryKey: ["license", id],
    queryFn: () => getLicense(id!),
    enabled: Boolean(id),
  });
  const mutation = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const response = await fetch(
        id ? `/api/licenses/${id}` : "/api/licenses",
        {
          method: id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(licensePayload(form)),
        },
      );
      if (!response.ok) throw new Error("Unable to save license");
    },
    onSuccess: () => router.push("/licenses"),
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
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-ldb-dark">
      <header className="flex h-12 shrink-0 items-center border-b border-dashboard-border px-4">
        <div>
          <h1 className="text-base font-semibold text-ldb-dark">
            {id
              ? licenseQuery.data?.shortName || t("editTitle")
              : t("addTitle")}
          </h1>
          {id ? (
            <p className="mt-0.5 text-xs text-dashboard-input-text">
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
          mutation.mutate(event.currentTarget);
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <LicenseFields
            key={licenseQuery.data?.id ?? "new"}
            license={licenseQuery.data}
            disabled={mutation.isPending}
          />
        </div>
        <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-dashboard-border bg-white px-4 py-2">
          {mutation.isError ? (
            <p role="alert" className="mr-auto text-xs text-license-error">
              {t("saveError")}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutation.isPending}
            onClick={() => router.push("/licenses")}
            className="min-w-21 rounded-sm border-ldb-light text-xs text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover"
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={mutation.isPending}
            className="min-w-21 rounded-sm bg-ldb-light text-xs hover:bg-ldb-hover"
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
