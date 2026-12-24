// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { ActionButton } from "@/components/ui/action-button";
import { LocalIcon } from "@/components/ui/local-icon";
import { TwoColumnLayout } from "@/components/ui/two-column-layout";
import {
  TransferFormatSelector,
  type TransferFormat,
} from "@/components/ui/transfer-format-selector";
import {
  exportObligations,
  importObligations,
  type ObligationImportResult,
} from "@/lib/obligations-client";
import {
  obligationsFromCsv,
  obligationsToCsv,
  ObligationImportValidationError,
  validateObligations,
  type TransferObligation,
} from "@/lib/obligation-transfer";

export function ExportImportObligationsPage() {
  const t = useTranslations("ExportImportObligations");
  const baseUrl = useObligationApiUrl();
  const client = useQueryClient();
  const [exportFormat, setExportFormat] = useState<TransferFormat | null>(null);
  const [importFormat, setImportFormat] = useState<TransferFormat | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<TransferObligation[] | null>(null);
  const [results, setResults] = useState<ObligationImportResult[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (pending && dialog.current && !dialog.current.open)
      dialog.current.showModal();
    if (!pending && dialog.current?.open) dialog.current.close();
  }, [pending]);
  async function doExport() {
    if (!exportFormat) {
      setStatus(t("formatRequired"));
      return;
    }
    setBusy(true);
    setStatus(null);
    setResults([]);
    try {
      const obligations = await exportObligations(baseUrl);
      const content =
        exportFormat === "json"
          ? JSON.stringify(obligations, null, 2)
          : obligationsToCsv(obligations);
      const url = URL.createObjectURL(
        new Blob([content], {
          type: exportFormat === "json" ? "application/json" : "text/csv",
        }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `obligations.${exportFormat}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatus(t("exported", { count: obligations.length }));
    } catch {
      setStatus(t("exportError"));
    } finally {
      setBusy(false);
    }
  }
  async function submitImport(
    items: TransferObligation[],
    allowOverwrite: boolean,
  ) {
    setBusy(true);
    try {
      const data = await importObligations(baseUrl, items, allowOverwrite);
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
      await Promise.all([
        client.invalidateQueries({ queryKey: ["obligations"] }),
        client.invalidateQueries({ queryKey: ["obligation"] }),
      ]);
      setBusy(false);
    }
  }
  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!importFormat) {
      setStatus(t("formatRequired"));
      return;
    }
    setBusy(true);
    setStatus(null);
    setResults([]);
    let items: TransferObligation[];
    let content: string;
    try {
      content = await file.text();
    } catch {
      setStatus(t("importReadError"));
      setBusy(false);
      return;
    }
    try {
      if (importFormat === "json") {
        const parsed: TransferObligation[] | { data: TransferObligation[] } =
          JSON.parse(content.replace(/^\uFEFF/, ""));
        items = validateObligations(
          Array.isArray(parsed) ? parsed : parsed.data,
        );
      } else items = obligationsFromCsv(content);
    } catch (error) {
      setStatus(
        error instanceof ObligationImportValidationError
          ? error.code === "empty"
            ? t("importEmpty")
            : error.row !== undefined
              ? t("importInvalidRow", { row: error.row })
              : t("importError")
          : t("importError"),
      );
      setBusy(false);
      return;
    }
    if (items.some((item) => item.id)) {
      setPending(items);
      setBusy(false);
      return;
    }
    await submitImport(items, false);
  }
  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-6 flex min-h-16 items-center border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
      </header>
      <div className="px-6 py-4">
        <TwoColumnLayout
          className="md:grid-rows-(--license-transfer-rows) md:gap-y-2"
          columnClassName="md:row-span-4 md:grid md:grid-rows-subgrid"
          first={
            <section className="grid content-start gap-2 md:row-span-4 md:grid-rows-subgrid">
              <h2 className="text-lg font-semibold">{t("exportTitle")}</h2>
              <p className="text-base leading-relaxed">
                {t("exportDescription")}
              </p>
              <TransferFormatSelector
                name="export-format"
                legend={t("chooseFormat")}
                value={exportFormat}
                onChange={(format) => {
                  setExportFormat(format);
                  setStatus(null);
                }}
                allowClear
                hint={t("formatHint")}
              />
              <ActionButton
                type="button"
                variant="outline"
                className="w-fit"
                disabled={busy}
                onClick={doExport}
              >
                <LocalIcon name="export_24px_login.svg" /> {t("exportAction")}
              </ActionButton>
            </section>
          }
          second={
            <section className="grid content-start gap-2 md:row-span-4 md:grid-rows-subgrid">
              <h2 className="text-lg font-semibold">{t("importTitle")}</h2>
              <p className="text-base leading-relaxed">
                {t("importDescription")}
              </p>
              <TransferFormatSelector
                name="import-format"
                legend={t("chooseFormat")}
                value={importFormat}
                onChange={(format) => {
                  setImportFormat(format);
                  setStatus(null);
                }}
                allowClear
                hint={t("formatHint")}
              />
              <input
                ref={input}
                type="file"
                accept={
                  importFormat === "json"
                    ? ".json,application/json"
                    : importFormat === "csv"
                      ? ".csv,text/csv"
                      : undefined
                }
                onChange={chooseFile}
                className="hidden"
              />
              <ActionButton
                type="button"
                variant="outline"
                className="w-fit"
                disabled={busy}
                onClick={() => {
                  if (importFormat) input.current?.click();
                  else setStatus(t("formatRequired"));
                }}
              >
                <LocalIcon name="import_24px.svg" /> {t("importAction")}
              </ActionButton>
            </section>
          }
        />
        {status && (
          <p role="status" className="mt-4">
            {status}
          </p>
        )}
        {results.length > 0 && (
          <ul className="mt-4">
            {results.map((result, index) => (
              <li key={`${result.data?.id ?? index}-${index}`}>
                {result.data?.topic ?? `${index + 1}`}: {result.status}{" "}
                {result.message}
              </li>
            ))}
          </ul>
        )}
        <dialog
          ref={dialog}
          onClose={() => setPending(null)}
          onCancel={(event) => {
            if (busy) event.preventDefault();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              if (!busy) setPending(null);
            }
          }}
          aria-labelledby="confirm-obligation-import"
          className="m-auto w-full max-w-md rounded bg-white p-6 shadow-xl backdrop:bg-black/75"
        >
          <h2 id="confirm-obligation-import" className="text-lg font-semibold">
            {t("confirmTitle")}
          </h2>
          <p className="mt-3">{t("confirmOverwrite")}</p>
          <div className="mt-4 flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setPending(null)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="button"
              disabled={busy}
              onClick={() => {
                if (pending) {
                  const items = pending;
                  setPending(null);
                  void submitImport(items, true);
                }
              }}
            >
              {t("confirm")}
            </ActionButton>
          </div>
        </dialog>
      </div>
    </div>
  );
}
