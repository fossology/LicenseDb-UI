// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { classificationStyle } from "@/lib/obligation-styles";
import type { Setting } from "@/types/obligations";

export function ObligationClassification({
  value,
  settings,
}: {
  value: string;
  settings: Setting[];
}) {
  const color = settings.find((item) => item.value === value)?.color;
  return (
    <span
      className="inline-block rounded border border-dashboard-border px-2 py-0.5"
      style={classificationStyle(color)}
    >
      {value || "-"}
    </span>
  );
}
