// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { useTranslations } from "next-intl";
import type { License } from "@/types/licenses";

export function LicenseStatus({
  license,
}: {
  license: Pick<License, "active" | "copyleft" | "osiApproved">;
}) {
  const t = useTranslations("LicenseDetails");
  const status = [
    { key: "active", enabled: license.active },
    { key: "copyleft", enabled: license.copyleft },
    { key: "osiApproved", enabled: license.osiApproved },
  ] as const;
  const enabled = status.filter((item) => item.enabled);

  return enabled.length
    ? enabled.map(({ key }) => (
        <span
          key={key}
          className="rounded-sm bg-dashboard-border px-1 py-0.5 text-sm"
        >
          {t(key)}
        </span>
      ))
    : "-";
}
