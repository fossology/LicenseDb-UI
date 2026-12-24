// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { LocalIcon } from "@/components/ui/local-icon";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { TwoColumnLayout } from "@/components/ui/two-column-layout";
import { useLicenseApiUrl } from "@/components/license-api-provider";
import {
  exportLicenses as fetchLicenseExport,
  importLicenses as sendLicenseImport,
  type LicenseImportResult,
} from "@/lib/licenses-client";
import {
  licensesFromCsv,
  licensesToCsv,
  validateLicenses,
  type TransferLicense,
} from "@/lib/license-transfer";

type Format = "json" | "csv";

function FormatSelector({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Format;
  onChange: (format: Format) => void;
}) {
  const t = useTranslations("ExportImportLicenses");
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="mb-1">{t("chooseFormat")}</legend>
      <div className="flex gap-4">
        {(["json", "csv"] as const).map((format) => (
          <label key={format} className="flex items-center gap-1.5">
            <input
              type="radio"
              name={name}
              checked={value === format}
              onChange={() => onChange(format)}
              className="size-4 accent-ldb-light"
            />
            {format.toUpperCase()}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ExportImportLicensesPage() {
  const t = useTranslations("ExportImportLicenses");
  const queryClient = useQueryClient();
  const baseUrl = useLicenseApiUrl();
  const [exportFormat, setExportFormat] = useState<Format>("json");
  const [importFormat, setImportFormat] = useState<Format>("json");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingImport, setPendingImport] = useState<TransferLicense[] | null>(
    null,
  );
  const [results, setResults] = useState<LicenseImportResult[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = confirmDialog.current;
    if (pendingImport && dialog && !dialog.open) dialog.showModal();
    if (!pendingImport && dialog?.open) dialog.close();
  }, [pendingImport]);

  async function exportLicenses() {
    setBusy(true);
    setStatus(null);
    setResults([]);
    try {
      const licenses = await fetchLicenseExport(baseUrl);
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
    if (licenses.some((license) => license.id != null)) {
      setPendingImport(licenses);
      setBusy(false);
      return;
    }
    await submitImport(licenses, false);
  }

  async function submitImport(
    licenses: TransferLicense[],
    allowOverwrite: boolean,
  ) {
    setBusy(true);
    try {
      const data = await sendLicenseImport(baseUrl, licenses, allowOverwrite);
      setResults(data);
      const imported = data.filter(
        (item) => item.status === 200 || item.status === 201,
      ).length;
      if (imported > 0) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["licenses"] }),
          queryClient.invalidateQueries({ queryKey: ["license"] }),
        ]);
      }
      setStatus(
        imported === data.length
          ? t("imported", { count: imported })
          : t("partiallyImported", { imported, total: data.length }),
      );
    } catch {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["licenses"] }),
        queryClient.invalidateQueries({ queryKey: ["license"] }),
      ]);
      setStatus(t("importUnconfirmed"));
    } finally {
      setBusy(false);
    }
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
          className="md:grid-rows-(--license-transfer-rows) md:gap-y-3"
          columnClassName="md:row-span-4 md:grid md:grid-rows-subgrid"
          first={
            <section className="grid content-start gap-3 md:row-span-4 md:grid-rows-subgrid">
              <h2 className="text-lg font-semibold">{t("exportTitle")}</h2>
              <p className="text-base leading-relaxed">
                {t("exportDescription")}
              </p>
              <FormatSelector
                name="export-format"
                value={exportFormat}
                onChange={setExportFormat}
              />
              <Button
                type="button"
                size="sm"
                onClick={exportLicenses}
                disabled={busy}
                className="h-10 w-fit rounded-sm bg-white px-4 text-sm text-ldb-light ring-1 ring-ldb-light hover:bg-license-accent-soft"
              >
                <LocalIcon name="export_24px_login.svg" /> {t("exportAction")}
              </Button>
            </section>
          }
          second={
            <section className="grid content-start gap-3 md:row-span-4 md:grid-rows-subgrid">
              <h2 className="text-lg font-semibold">{t("importTitle")}</h2>
              <p className="text-base leading-relaxed">
                {t("importDescription")}
              </p>
              <FormatSelector
                name="import-format"
                value={importFormat}
                onChange={setImportFormat}
              />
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
                className="h-10 w-fit rounded-sm bg-white px-4 text-sm text-ldb-light ring-1 ring-ldb-light hover:bg-license-accent-soft"
              >
                <LocalIcon name="import_24px.svg" /> {t("importAction")}
              </Button>
            </section>
          }
        />
        {status ? (
          <p role="status" className="mt-4 text-sm text-dashboard-input-text">
            {status}
          </p>
        ) : null}
        {results.length ? (
          <ul
            className="mt-4 grid gap-1 text-sm text-dashboard-input-text"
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
      <dialog
        ref={confirmDialog}
        onClose={() => setPendingImport(null)}
        aria-labelledby="confirm-license-import-title"
        aria-describedby="confirm-license-import-description"
        className="m-auto w-(--license-dialog-width) max-w-2xl rounded-sm bg-white p-8 text-dashboard-ink shadow-xl backdrop:bg-black/75"
      >
        {pendingImport ? (
          <>
            <h2
              id="confirm-license-import-title"
              className="text-lg font-semibold"
            >
              {t("confirmImportTitle")}
            </h2>
            <p id="confirm-license-import-description" className="mt-4 text-sm">
              {t("confirmImportDescription")}
            </p>
            {pendingImport.some(
              (license) =>
                license.id != null &&
                (license.shortname == null ||
                  license.text == null ||
                  license.external_ref == null),
            ) ? (
              <p className="mt-4 text-sm">{t("partialImportWarning")}</p>
            ) : null}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingImport(null)}
                className="h-10 rounded-sm border-ldb-light px-4 text-sm text-ldb-light hover:bg-license-accent-soft"
              >
                {t("cancelImport")}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (!pendingImport) return;
                  setPendingImport(null);
                  void submitImport(pendingImport, true);
                }}
                className="h-10 rounded-sm bg-ldb-light px-4 text-sm hover:bg-ldb-hover"
              >
                {t("confirmImport")}
              </Button>
            </div>
          </>
        ) : null}
      </dialog>
    </div>
  );
}
