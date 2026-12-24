// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { ObligationClassification } from "@/components/obligation-classification";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { ComparisonSelector } from "@/components/ui/comparison-selector";
import { LocalIcon } from "@/components/ui/local-icon";
import { TwoColumnLayout } from "@/components/ui/two-column-layout";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  getObligation,
  getObligationSettings,
  listObligations,
} from "@/lib/obligations-client";
import type { Obligation, Setting } from "@/types/obligations";

const PICKER_PAGE_SIZE = 20;

function ObligationPicker({
  onChoose,
  onClose,
}: {
  onChoose: (item: Obligation) => void;
  onClose: () => void;
}) {
  const t = useTranslations("CompareObligations");
  const list = useTranslations("ObligationsPage");
  const baseUrl = useObligationApiUrl();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const searchPending = search.trim() !== debouncedSearch;
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["obligations", "picker", page, debouncedSearch],
    queryFn: () =>
      listObligations(baseUrl, {
        page,
        limit: PICKER_PAGE_SIZE,
        search: debouncedSearch,
        orderBy: "asc",
      }),
    enabled: !searchPending,
  });
  const items = query.data?.data ?? [];
  const selected = items.find((item) => item.id === selectedId);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      searchInput.current?.focus();
    }
  }, []);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="obligation-picker-title"
      className="m-auto w-(--license-dialog-width) max-w-2xl bg-transparent p-0 backdrop:bg-black/75"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (selected) {
            dialog.current?.close();
            onChoose(selected);
          }
        }}
        className="max-h-(--license-picker-max-height) w-full overflow-y-auto rounded-sm border border-dashboard-border bg-white p-8 text-dashboard-ink shadow-xl"
      >
        <header className="flex items-center justify-between">
          <h2 id="obligation-picker-title" className="text-lg font-semibold">
            {t("searchTitle")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("closePicker")}
            onClick={() => dialog.current?.close()}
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
            ref={searchInput}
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
          {searchPending || query.isLoading ? (
            <p className="py-4 text-center text-sm">{list("loading")}</p>
          ) : query.isError ? (
            <p
              role="alert"
              className="py-4 text-center text-sm text-license-error"
            >
              {t("unavailable")}
            </p>
          ) : items.length ? (
            items.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 py-1 text-sm text-ldb-dark hover:text-ldb-light"
              >
                <input
                  type="checkbox"
                  checked={selectedId === item.id}
                  onChange={() =>
                    setSelectedId(selectedId === item.id ? null : item.id)
                  }
                  className="size-4 rounded-sm border-dashboard-border accent-ldb-light"
                />
                <span className="truncate">{item.topic}</span>
              </label>
            ))
          ) : (
            <p className="py-4 text-center text-sm text-dashboard-input-text">
              {search ? t("noSearchResults") : t("noObligations")}
            </p>
          )}
        </fieldset>
        {(page > 1 || (query.data?.total ?? 0) > PICKER_PAGE_SIZE) && (
          <div className="mt-2 flex items-center justify-between gap-2">
            <ActionButton
              type="button"
              variant="outline"
              disabled={searchPending || page <= 1}
              onClick={() => {
                setPage(page - 1);
                setSelectedId(null);
              }}
            >
              {list("previousPage")}
            </ActionButton>
            <span>{page}</span>
            <ActionButton
              type="button"
              variant="outline"
              disabled={
                searchPending ||
                page * PICKER_PAGE_SIZE >= (query.data?.total ?? 0)
              }
              onClick={() => {
                setPage(page + 1);
                setSelectedId(null);
              }}
            >
              {list("nextPage")}
            </ActionButton>
          </div>
        )}
        <footer className="mt-3 flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="outline"
            onClick={() => dialog.current?.close()}
          >
            {t("cancel")}
          </ActionButton>
          <ActionButton type="submit" disabled={!selected || searchPending}>
            {t("addToCompare")}
          </ActionButton>
        </footer>
      </form>
    </dialog>
  );
}

function ComparisonSlot({
  item,
  onChange,
  classifications,
}: {
  item: Obligation | null;
  onChange: () => void;
  classifications: Setting[];
}) {
  const t = useTranslations("CompareObligations");
  const list = useTranslations("ObligationsPage");
  if (!item)
    return (
      <ComparisonSelector
        icon="obligations_outline.svg"
        prompt={t("selectObligation")}
        action={t("addToCompare")}
        onSelect={onChange}
      />
    );
  return (
    <section className="grid content-start gap-3 rounded border border-dashboard-border p-4">
      <ActionButton type="button" variant="outline" onClick={onChange}>
        {t("changeObligation")}
      </ActionButton>
      <dl className="grid gap-3">
        <div>
          <dt>{t("topic")}</dt>
          <dd>{item.topic}</dd>
        </div>
        <div>
          <dt>{t("classification")}</dt>
          <dd>
            <ObligationClassification
              value={item.classification}
              settings={classifications}
            />
          </dd>
        </div>
        <div>
          <dt>{t("type")}</dt>
          <dd>{item.type}</dd>
        </div>
        <div>
          <dt>{t("category")}</dt>
          <dd>{item.category}</dd>
        </div>
        <div>
          <dt>{t("associatedLicenses")}</dt>
          <dd className="break-all">
            {item.license_ids?.join(", ") || t("notAvailable")}
          </dd>
        </div>
        <div>
          <dt>{t("comments")}</dt>
          <dd className="whitespace-pre-wrap">
            {item.comment || t("notAvailable")}
          </dd>
        </div>
        <div>
          <dt>{t("status")}</dt>
          <dd>
            {[
              item.active ? t("active") : "",
              item.text_updatable ? t("textUpdatable") : "",
            ]
              .filter(Boolean)
              .join(", ") || t("notAvailable")}
          </dd>
        </div>
        <div>
          <dt>{list("fullText")}</dt>
          <dd className="whitespace-pre-wrap break-words">{item.text}</dd>
        </div>
      </dl>
    </section>
  );
}

export function CompareObligationsPage() {
  const t = useTranslations("CompareObligations");
  const settings = useTranslations("ObligationSettings");
  const baseUrl = useObligationApiUrl();
  const initialId = useSearchParams().get("first");
  const [first, setFirst] = useState<Obligation | null>(null);
  const [second, setSecond] = useState<Obligation | null>(null);
  const [slot, setSlot] = useState<1 | 2 | null>(null);
  const initial = useQuery({
    queryKey: ["obligation", initialId],
    queryFn: () => getObligation(baseUrl, initialId!),
    enabled: Boolean(initialId),
  });
  const options = useQuery({
    queryKey: ["obligation-settings"],
    queryFn: () => getObligationSettings(baseUrl),
  });
  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 items-center border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
      </header>
      <div className="p-8">
        {initial.isError && <p role="alert">{t("unavailable")}</p>}
        {options.isError && <p role="alert">{settings("unavailable")}</p>}
        <TwoColumnLayout
          first={
            <ComparisonSlot
              item={first ?? initial.data ?? null}
              onChange={() => setSlot(1)}
              classifications={options.data?.classification ?? []}
            />
          }
          second={
            <ComparisonSlot
              item={second}
              onChange={() => setSlot(2)}
              classifications={options.data?.classification ?? []}
            />
          }
        />
      </div>
      {slot && (
        <ObligationPicker
          onClose={() => setSlot(null)}
          onChoose={(item) => {
            if (slot === 1) setFirst(item);
            else setSecond(item);
            setSlot(null);
          }}
        />
      )}
    </div>
  );
}
