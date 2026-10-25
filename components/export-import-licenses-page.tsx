// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { LocalIcon } from "@/components/ui/local-icon";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  licensesFromCsv,
  licensesToCsv,
  validateLicenses,
  type TransferLicense,
} from "@/lib/license-transfer";

type Format = "json" | "csv";
type ImportResult = {
  status: number;
  shortname?: string;
  id?: string;
  message?: string;
  error?: string;
};

export function ExportImportLicensesPage() {
  const t = useTranslations("ExportImportLicenses");
  const [exportFormat, setExportFormat] = useState<Format>("json");
  const [importFormat, setImportFormat] = useState<Format>("json");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [allowOverwrite, setAllowOverwrite] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);
  const importInput = useRef<HTMLInputElement>(null);

  async function exportLicenses() {
    setBusy(true);
    setStatus(null);
    setResults([]);
    try {
      const response = await fetch("/api/licenses/transfer", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to export licenses");
      const licenses = (await response.json()) as TransferLicense[];
      const content =
        exportFormat === "json"
          ? JSON.stringify(licenses, null, 2)
          : licensesToCsv(licenses);
      const blob = new Blob([content], {
        type: exportFormat === "json" ? "application/json" : "text/csv",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `licenses.${exportFormat}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatus(t("exported", { count: licenses.length }));
    } catch {
      setStatus(t("exportError"));
    } finally {
      setBusy(false);
    }
  }

  async function importLicenses(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setStatus(null);
    setResults([]);
    let licenses: TransferLicense[];
    try {
      const content = await file.text();
      licenses =
        importFormat === "json"
          ? validateLicenses(JSON.parse(content))
          : licensesFromCsv(content);
    } catch {
      setStatus(t("importError"));
      setBusy(false);
      return;
    }
    if (!allowOverwrite && licenses.some((license) => license.id != null)) {
      setStatus(t("overwriteRequired"));
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/licenses/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenses, allowOverwrite }),
      });
      if (!response.ok) throw new Error("Unable to confirm import");
      const data = ((await response.json()) as { data: ImportResult[] }).data;
      setResults(data);
      const imported = data.filter(
        (item) => item.status === 200 || item.status === 201,
      ).length;
      setStatus(
        imported === data.length
          ? t("imported", { count: imported })
          : t("partiallyImported", { imported, total: data.length }),
      );
    } catch {
      setStatus(t("importUnconfirmed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-svh bg-white text-ldb-dark">
      <header className="flex h-12 items-center border-b border-dashboard-border px-4">
        <h1 className="text-base font-semibold">{t("title")}</h1>
      </header>
      <main className="grid max-w-5xl gap-5 p-4 md:grid-cols-2 md:gap-0">
        <section className="grid content-start gap-3 md:pr-5">
          <h2 className="text-xs font-semibold">{t("exportTitle")}</h2>
          <p className="text-xs leading-relaxed">{t("exportDescription")}</p>
          <fieldset className="grid gap-2 text-xs">
            <legend className="mb-1">{t("chooseFormat")}</legend>
            <div className="flex gap-4">
              {(["json", "csv"] as const).map((format) => (
                <label key={format} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="export-format"
                    checked={exportFormat === format}
                    onChange={() => setExportFormat(format)}
                    className="size-3 accent-ldb-light"
                  />
                  {format.toUpperCase()}
                </label>
              ))}
            </div>
          </fieldset>
          <Button
            type="button"
            size="sm"
            onClick={exportLicenses}
            disabled={busy}
            className="w-fit rounded-sm bg-white px-2 text-xs text-ldb-light ring-1 ring-ldb-light hover:bg-license-accent-soft"
          >
            <LocalIcon name="export_24px_login.svg" /> {t("exportAction")}
          </Button>
        </section>
        <section className="grid content-start gap-3 border-dashboard-border md:border-l md:pl-5">
          <h2 className="text-xs font-semibold">{t("importTitle")}</h2>
          <p className="text-xs leading-relaxed">{t("importDescription")}</p>
          <fieldset className="grid gap-2 text-xs">
            <legend className="mb-1">{t("chooseFormat")}</legend>
            <div className="flex gap-4">
              {(["json", "csv"] as const).map((format) => (
                <label key={format} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="import-format"
                    checked={importFormat === format}
                    onChange={() => setImportFormat(format)}
                    className="size-3 accent-ldb-light"
                  />
                  {format.toUpperCase()}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-start gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={allowOverwrite}
              onChange={(event) => setAllowOverwrite(event.target.checked)}
              disabled={busy}
              className="mt-0.5 size-3 accent-ldb-light"
            />
            {t("allowOverwrite")}
          </label>
          <input
            ref={importInput}
            type="file"
            accept={
              importFormat === "json"
                ? ".json,application/json"
                : ".csv,text/csv"
            }
            onChange={importLicenses}
            className="hidden"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => importInput.current?.click()}
            disabled={busy}
            className="w-fit rounded-sm bg-white px-2 text-xs text-ldb-light ring-1 ring-ldb-light hover:bg-license-accent-soft"
          >
            <LocalIcon name="import_24px.svg" /> {t("importAction")}
          </Button>
        </section>
        {status ? (
          <p
            role="status"
            className="text-xs text-dashboard-input-text md:col-span-2"
          >
            {status}
          </p>
        ) : null}
        {results.length ? (
          <ul
            className="grid gap-1 text-xs text-dashboard-input-text md:col-span-2"
            aria-label={t("importResults")}
          >
            {results.map((result, index) => (
              <li key={`${result.id ?? result.error ?? index}-${index}`}>
                {result.shortname ??
                  result.error ??
                  `${t("record")} ${index + 1}`}
                :{" "}
                {result.status === 200
                  ? t("updated")
                  : result.status === 201
                    ? t("created")
                    : (result.message ?? t("failed"))}
              </li>
            ))}
          </ul>
        ) : null}
      </main>
    </div>
  );
}
