// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { LocalIcon } from "@/components/ui/local-icon";
import { DEFAULT_CLASSIFICATION_COLOR } from "@/lib/obligation-styles";
import type { Setting, SettingKind } from "@/types/obligations";

export function ObligationSettingsSection({
  kind,
  items,
  pending,
  onAdd,
  onRemove,
}: {
  kind: SettingKind;
  items: Setting[];
  pending: boolean;
  onAdd: (value: string, color: string, onSuccess: () => void) => void;
  onRemove: (value: string) => void;
}) {
  const t = useTranslations("ObligationSettings");
  const [value, setValue] = useState("");
  const [color, setColor] = useState(DEFAULT_CLASSIFICATION_COLOR);
  const title =
    kind === "type"
      ? t("typeTitle")
      : kind === "category"
        ? t("categoryTitle")
        : t("classificationTitle");
  const placeholder =
    kind === "type"
      ? t("typePlaceholder")
      : kind === "category"
        ? t("categoryPlaceholder")
        : t("classificationPlaceholder");
  const listTitle =
    kind === "type"
      ? t("typeList")
      : kind === "category"
        ? t("categoryList")
        : t("classificationList");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (value.trim()) onAdd(value, color, () => setValue(""));
  }
  const inputClass =
    "h-10 min-w-0 w-full rounded-sm border border-dashboard-input-border bg-white px-3 text-sm text-dashboard-ink outline-none focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15";
  return (
    <section className="grid gap-3 border-b border-dashboard-divider pb-4 last:border-b-0 last:pb-0">
      <h2 className="text-base font-semibold">{title}</h2>
      <form
        onSubmit={submit}
        className={
          kind === "classification"
            ? "grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)_auto]"
            : "flex flex-wrap items-center gap-3"
        }
      >
        {kind === "classification" && (
          <>
            <label className="w-full min-w-0 sm:max-w-80">
              <span className="sr-only">{t("color")}</span>
              <input
                type="text"
                required
                pattern="#[0-9a-fA-F]{6}"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                disabled={pending}
                className={inputClass}
              />
            </label>
            <label>
              <span className="sr-only">{t("colorPicker")}</span>
              <input
                type="color"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(color)
                    ? color
                    : DEFAULT_CLASSIFICATION_COLOR
                }
                onChange={(event) => setColor(event.target.value)}
                disabled={pending}
                className="h-10 w-16 cursor-pointer rounded-sm border border-dashboard-input-border"
              />
            </label>
          </>
        )}
        <label className="w-full min-w-0 sm:max-w-80">
          <span className="sr-only">{title}</span>
          <input
            required
            value={value}
            placeholder={placeholder}
            onChange={(event) => setValue(event.target.value)}
            disabled={pending}
            className={inputClass}
          />
        </label>
        <ActionButton type="submit" disabled={pending} className="w-fit">
          <LocalIcon name="plus_24px.svg" className="brightness-0 invert" />
          {t("add")}
        </ActionButton>
      </form>
      <div>
        <h3 className="mb-1 text-sm font-medium">{listTitle}</h3>
        <ul className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li
              key={item.value}
              className="flex min-w-0 items-center gap-1 rounded-sm border border-dashboard-border px-1.5 py-0.5 text-sm"
            >
              {kind === "classification" && (
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 rounded-full border border-dashboard-border"
                  style={{ backgroundColor: item.color }}
                />
              )}
              <span className="break-all">
                {item.value}
                {kind === "classification" && item.color
                  ? ` - ${item.color}`
                  : ""}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={pending}
                aria-label={t("remove", { value: item.value })}
                onClick={() => onRemove(item.value)}
                className="size-6 shrink-0 text-ldb-light hover:bg-license-accent-soft"
              >
                <LocalIcon name="close_24px.svg" size={14} />
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
