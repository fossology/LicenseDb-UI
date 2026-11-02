// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export const DEFAULT_CLASSIFICATION_COLOR = "#00ff00";

export function classificationClass(classification: string) {
  switch (classification.toUpperCase()) {
    case "GREEN":
      return "bg-obligation-classification-green text-white";
    case "YELLOW":
      return "bg-obligation-classification-yellow text-dashboard-ink";
    case "ORANGE":
      return "bg-obligation-classification-orange text-white";
    case "RED":
      return "bg-obligation-classification-red text-white";
    default:
      return "border border-dashboard-border bg-white text-dashboard-ink";
  }
}
