// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { diffWordsWithSpace } from "diff";

export type DiffValue = string | number | boolean | null | undefined | object;

export type DiffLine = {
  parts: Array<{ value: string; changed: boolean }>;
  changed: boolean;
};

function displayValue(value: DiffValue): string {
  return typeof value === "string"
    ? value
    : (JSON.stringify(value, null, 2) ?? "");
}

export function createDiff(oldValue: DiffValue, newValue: DiffValue) {
  const parts = diffWordsWithSpace(
    displayValue(oldValue),
    displayValue(newValue),
  );

  function lines(side: "old" | "new"): DiffLine[] {
    const result: DiffLine[] = [{ parts: [], changed: false }];
    let hasText = false;
    for (const part of parts) {
      if (side === "old" ? part.added : part.removed) continue;
      const changed = Boolean(side === "old" ? part.removed : part.added);
      const pieces = part.value.split("\n");
      for (let index = 0; index < pieces.length; index++) {
        if (index > 0) {
          if (changed) result[result.length - 1].changed = true;
          result.push({ parts: [], changed: false });
        }
        if (pieces[index]) {
          result[result.length - 1].parts.push({
            value: pieces[index],
            changed,
          });
          if (changed) result[result.length - 1].changed = true;
          hasText = true;
        }
      }
      if (part.value) hasText = true;
    }
    return hasText ? result : [];
  }

  const oldLines = lines("old");
  const newLines = lines("new");
  return {
    oldLines,
    newLines,
    removed: oldLines.filter((line) => line.changed).length,
    added: newLines.filter((line) => line.changed).length,
  };
}
