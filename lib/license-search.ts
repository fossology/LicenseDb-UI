// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export function selectLicenses<T extends { risk: number | null }>(
  licenses: T[],
  options: {
    risks: number[];
    sortByRisk: boolean;
    descending: boolean;
    page: number;
    limit: number;
  },
) {
  const filtered = options.risks.length
    ? licenses.filter(
        (license) =>
          license.risk !== null && options.risks.includes(license.risk),
      )
    : [...licenses];
  if (options.sortByRisk) {
    filtered.sort((a, b) => {
      if (a.risk === null) return b.risk === null ? 0 : 1;
      if (b.risk === null) return -1;
      return (a.risk - b.risk) * (options.descending ? -1 : 1);
    });
  }
  const start = (options.page - 1) * options.limit;
  return {
    data: filtered.slice(start, start + options.limit),
    resourceCount: filtered.length,
  };
}
