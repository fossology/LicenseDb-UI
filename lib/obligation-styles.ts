// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export const DEFAULT_CLASSIFICATION_COLOR = "#008000";

export function classificationStyle(color: string | undefined) {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return undefined;
  const channels = [1, 3, 5].map((position) => {
    const channel = parseInt(color.slice(position, position + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return {
    backgroundColor: color,
    color: luminance > 0.179 ? "var(--color-black)" : "var(--color-white)",
  };
}
