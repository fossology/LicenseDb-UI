// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LocalIcon } from "@/components/ui/local-icon";
import { useDeferredValue, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

type License = {
  id: string;
  spdxId: string;
  shortName: string;
  fullName: string;
  text: string;
  risk: number | null;
};

type LicensesResponse = {
  data: License[];
  pagination: {
    resourceCount: number;
    totalPages: number;
    page: number;
    limit: number;
  };
};

type LicenseQuery = {
  page: number;
  limit: number;
  search: string;
  sortBy: "shortname" | "risk";
  sortOrder: "asc" | "desc";
  risk: string;
};

type SortOption = "nameAsc" | "nameDesc" | "risk";
type RiskLevel = 0 | 2 | 3 | 4 | 5;

async function getLicenses(query: LicenseQuery) {
  const parameters = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    search: query.search,
    sortBy: query.sortBy,
    sortOrder: query.sortOrder,
  });
  if (query.risk) parameters.set("risk", query.risk);
  const response = await fetch(`/api/licenses?${parameters}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Unable to load licenses");
  return response.json() as Promise<LicensesResponse>;
}

async function deleteLicense(id: string) {
  const response = await fetch(`/api/licenses/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error("Unable to delete license");
}

export function LicensesPage() {
  const t = useTranslations("LicensesPage");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [sortOption, setSortOption] = useState<SortOption | null>(null);
  const [riskLevels, setRiskLevels] = useState<RiskLevel[]>([]);
  const [sortOpen, setSortOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [licenseToDelete, setLicenseToDelete] = useState<License | null>(null);
  const query: LicenseQuery = {
    page,
    limit,
    search: deferredSearch,
    sortBy: sortOption === "risk" ? "risk" : ("shortname" as const),
    sortOrder: sortOption === "nameDesc" ? ("desc" as const) : ("asc" as const),
    risk: riskLevels.join(","),
  };
  const licensesQuery = useQuery({
    queryKey: ["licenses", query],
    queryFn: () => getLicenses(query),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteLicense,
    onSuccess: async () => {
      setLicenseToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["licenses"] });
    },
  });
  const licenses = licensesQuery.data?.data ?? [];
  const pagination = licensesQuery.data?.pagination;
  const sortLabels: Record<SortOption, string> = {
    nameAsc: t("sortNameAsc"),
    nameDesc: t("sortNameDesc"),
    risk: t("sortRisk"),
  };
  const riskOptions: { value: RiskLevel; label: string; className: string }[] =
    [
      {
        value: 5,
        label: t("riskRed"),
        className: "bg-license-risk-red text-white",
      },
      {
        value: 2,
        label: t("riskGreen"),
        className: "bg-license-risk-green text-white",
      },
      {
        value: 0,
        label: t("riskWhite"),
        className: "border border-dashboard-border bg-white text-ldb-dark",
      },
      {
        value: 4,
        label: t("riskOrange"),
        className: "bg-license-risk-orange text-white",
      },
      {
        value: 3,
        label: t("riskYellow"),
        className: "bg-license-risk-yellow text-license-ink-warning",
      },
    ];

  return (
    <div className="min-h-svh bg-white text-ldb-dark">
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-dashboard-border bg-white px-5 py-3 sm:px-8">
        <h1 className="text-xl font-semibold text-ldb-dark">{t("title")}</h1>
        <label className="relative block w-full max-w-56">
          <span className="sr-only">{t("search")}</span>
          <LocalIcon
            name="search_24px.svg"
            className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-dashboard-input-text"
          />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            type="search"
            placeholder={t("search")}
            className="h-8 w-full rounded border border-dashboard-border bg-white pr-3 pl-8 text-xs text-ldb-dark outline-none placeholder:text-dashboard-input-text focus:border-ldb-light focus:ring-2 focus:ring-ldb-light/15"
          />
        </label>
      </header>

      <div className="w-full p-5 sm:p-8">
        <section className="relative mb-4 flex items-start gap-3">
          <div className="relative">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSortOpen((open) => !open);
                setFiltersOpen(false);
              }}
              aria-expanded={sortOpen}
              aria-haspopup="menu"
              className="h-8 min-w-32 justify-between rounded-sm border-ldb-light bg-white px-2 text-xs font-medium text-ldb-light hover:bg-license-accent-soft"
            >
              <span>
                {sortOption
                  ? `${t("sortBy")}: ${sortLabels[sortOption]}`
                  : t("sortBy")}
              </span>
              <LocalIcon
                name="chevron_down_24px.svg"
                className={`size-3 transition-transform ${sortOpen ? "rotate-180" : ""}`}
              />
            </Button>
            {sortOpen ? (
              <div
                role="menu"
                aria-label={t("sortBy")}
                className="absolute top-9 left-0 z-20 w-32 overflow-hidden rounded-sm border border-dashboard-border bg-white py-1 text-xs shadow-md"
              >
                {(
                  [
                    ["nameAsc", t("sortNameAsc")],
                    ["nameDesc", t("sortNameDesc")],
                    ["risk", t("sortRisk")],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={sortOption === value}
                    onClick={() => {
                      setSortOption(value);
                      setPage(1);
                      setSortOpen(false);
                    }}
                    className={`block w-full px-2 py-1.5 text-left transition-colors hover:bg-license-accent-soft ${sortOption === value ? "bg-license-accent-soft text-ldb-light" : "text-ldb-dark"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFiltersOpen((open) => !open);
              setSortOpen(false);
            }}
            aria-expanded={filtersOpen}
            aria-haspopup="dialog"
            className="h-8 rounded-sm border-ldb-light bg-license-accent-soft px-2 text-xs font-medium text-ldb-light hover:bg-license-accent-soft"
          >
            <LocalIcon name="filter_24px.svg" className="size-3" />{" "}
            {t("filters")}
          </Button>
          {riskLevels.map((level) => {
            const option = riskOptions.find(({ value }) => value === level)!;
            return (
              <button
                key={level}
                type="button"
                onClick={() => {
                  setRiskLevels((current) =>
                    current.filter((value) => value !== level),
                  );
                  setPage(1);
                }}
                className="inline-flex h-5 items-center gap-1 rounded-sm bg-dashboard-border px-1.5 text-xs text-dashboard-input-text hover:bg-dashboard-border"
              >
                {option.label}
                <LocalIcon
                  name="close_24px.svg"
                  className="size-2.5 text-ldb-light"
                />
              </button>
            );
          })}
          {riskLevels.length ? (
            <button
              type="button"
              onClick={() => {
                setRiskLevels([]);
                setPage(1);
              }}
              className="h-5 text-xs font-medium text-ldb-light hover:underline"
            >
              {t("clearFilters")}
            </button>
          ) : null}
          {filtersOpen ? (
            <div
              role="dialog"
              aria-label={t("filters")}
              className="absolute top-9 left-35 z-20 w-48 rounded-sm border border-dashboard-border bg-white p-3 shadow-md"
            >
              <p className="mb-2 text-xs font-semibold text-ldb-dark">
                <LocalIcon
                  name="chevron_down_24px.svg"
                  className="mr-1 inline size-3 -rotate-90 text-ldb-light"
                />
                {t("riskLevel")}
              </p>
              <div className="grid gap-1.5">
                {riskOptions.map((option) => (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-2 text-xs text-ldb-dark"
                  >
                    <input
                      type="checkbox"
                      checked={riskLevels.includes(option.value)}
                      onChange={() => {
                        setRiskLevels((current) =>
                          current.includes(option.value)
                            ? current.filter((value) => value !== option.value)
                            : [...current, option.value],
                        );
                        setPage(1);
                      }}
                      className="size-3 rounded-sm border-dashboard-border accent-ldb-light"
                    />
                    <span
                      className={`rounded-sm px-2 py-1 text-xs font-medium ${option.className}`}
                    >
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}
        </section>
        <section className="overflow-hidden rounded-md border border-dashboard-border bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-license-table text-left text-xs">
              <thead className="bg-dashboard-border text-dashboard-input-text">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("spdxExpression")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("shortName")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("fullName")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("text")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("risk")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashboard-border">
                {licensesQuery.isError ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-license-error"
                    >
                      {t("unavailable")}
                    </td>
                  </tr>
                ) : licensesQuery.isLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-dashboard-input-text"
                    >
                      {t("loading")}
                    </td>
                  </tr>
                ) : licenses.length ? (
                  licenses.map((license) => (
                    <tr
                      key={license.id || license.spdxId}
                      className="text-ldb-dark"
                    >
                      <td className="px-4 py-3 font-medium">
                        <Link
                          href={`/licenses/${license.id}`}
                          className="text-ldb-dark hover:text-ldb-light hover:underline"
                        >
                          {license.spdxId || "-"}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/licenses/${license.id}`}
                          className="text-ldb-dark hover:text-ldb-light hover:underline"
                        >
                          {license.shortName || "-"}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{license.fullName || "-"}</td>
                      <td
                        className="max-w-80 truncate px-4 py-3"
                        title={license.text}
                      >
                        {license.text || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${riskOptions.find((option) => option.value === license.risk)?.className ?? "bg-license-surface text-dashboard-input-text"}`}
                        >
                          {riskOptions.find(
                            (option) => option.value === license.risk,
                          )?.label ??
                            license.risk ??
                            "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-ldb-light">
                          <Button
                            render={
                              <Link href={`/licenses/${license.id}/edit`} />
                            }
                            nativeButton={false}
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("editLicense")}
                            title={t("editLicense")}
                          >
                            <LocalIcon name="edit_24px.svg" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setLicenseToDelete(license)}
                            aria-label={t("deleteLicense")}
                            title={t("deleteLicense")}
                            className="hover:bg-license-error-soft hover:text-license-error"
                          >
                            <LocalIcon name="delete_24px.svg" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-dashboard-input-text"
                    >
                      {t("noLicenses")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-dashboard-border px-4 py-3 text-xs text-dashboard-input-text">
            <span>
              {t("showing", {
                from: licenses.length ? (page - 1) * limit + 1 : 0,
                to: (page - 1) * limit + licenses.length,
                total: pagination?.resourceCount ?? 0,
              })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                aria-label={t("previousPage")}
              >
                <LocalIcon name="chevron_left_24px.svg" />
              </Button>
              <span>
                {page} / {pagination?.totalPages ?? 1}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                disabled={page >= (pagination?.totalPages ?? 1)}
                onClick={() => setPage((current) => current + 1)}
                aria-label={t("nextPage")}
              >
                <LocalIcon name="chevron_right_24px.svg" />
              </Button>
              <label className="ml-2 flex items-center gap-2">
                <span>{t("rowsPerPage")}</span>
                <select
                  value={limit}
                  onChange={(event) => {
                    setLimit(Number(event.target.value));
                    setPage(1);
                  }}
                  className="h-7 rounded border border-dashboard-border bg-white px-1"
                >
                  <option value="15">15</option>
                  <option value="30">30</option>
                </select>
              </label>
            </div>
          </footer>
        </section>
      </div>
      {licenseToDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-license-title"
            className="w-full max-w-md rounded-sm bg-white p-5 shadow-xl"
          >
            <header className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center bg-license-warning-soft text-license-risk-orange">
                  <LocalIcon
                    name="alert_warning_outline.svg"
                    className="size-4"
                  />
                </span>
                <h2
                  id="delete-license-title"
                  className="text-sm font-semibold text-ldb-dark"
                >
                  {t("deleteTitle")}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => {
                  if (!deleteMutation.isPending) setLicenseToDelete(null);
                }}
                aria-label={t("closeDeleteDialog")}
                className="text-ldb-light"
              >
                <LocalIcon name="close_24px.svg" />
              </Button>
            </header>
            <p className="mt-4 text-xs leading-5 text-ldb-dark">
              {t("deleteConfirm", {
                name: licenseToDelete.shortName || licenseToDelete.fullName,
              })}
            </p>
            <p className="text-xs leading-5 text-ldb-dark">
              {t("deleteWarning")}
            </p>
            {deleteMutation.isError ? (
              <p role="alert" className="mt-3 text-xs text-license-error">
                {t("deleteError")}
              </p>
            ) : null}
            <footer className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLicenseToDelete(null)}
                disabled={deleteMutation.isPending}
                className="rounded-sm border-ldb-light text-ldb-light hover:bg-license-accent-soft"
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => deleteMutation.mutate(licenseToDelete.id)}
                disabled={deleteMutation.isPending}
                className="rounded-sm bg-license-risk-red text-white hover:bg-license-error"
              >
                {deleteMutation.isPending ? t("deleting") : t("delete")}
              </Button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
}
