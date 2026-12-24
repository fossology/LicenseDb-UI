// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { useTranslations } from "next-intl";

export function ObligationStatus({
  active,
  textUpdatable,
}: {
  active: boolean;
  textUpdatable: boolean;
}) {
  const t = useTranslations("ObligationDetails");
  const labels = [
    textUpdatable ? t("textUpdatable") : null,
    active ? t("active") : null,
  ].filter((label) => label !== null);
  return labels.length ? (
    <span className="flex flex-wrap gap-1">
      {labels.map((label) => (
        <span
          key={label}
          className="rounded-sm bg-[#ededed] px-2 py-0.5 text-sm text-dashboard-ink"
        >
          {label}
        </span>
      ))}
    </span>
  ) : (
    <span>{t("notAvailable")}</span>
  );
}
