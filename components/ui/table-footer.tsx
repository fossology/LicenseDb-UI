// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { Button } from "@/components/ui/button";
import { LocalIcon } from "@/components/ui/local-icon";

type TableFooterLabels = {
  showing: string;
  previous: string;
  previousPage: string;
  next: string;
  nextPage: string;
  currentPage: string;
  rowsPerPage: string;
};

export function PageSizeSelector({
  value,
  onChange,
  label,
  options,
}: {
  value: number;
  onChange: (size: number) => void;
  label: string;
  options: number[];
}) {
  return (
    <label className="relative flex items-center gap-2">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-7 appearance-none rounded border border-dashboard-input-border bg-white pr-7 pl-2 text-dashboard-input-text"
      >
        {options.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
      <LocalIcon
        name="chevron_down_24px.svg"
        size={14}
        className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2"
      />
    </label>
  );
}

export function TableFooter({
  page,
  pageSize,
  rowCount,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  labels,
}: {
  page: number;
  pageSize: number;
  rowCount: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions: number[];
  labels: TableFooterLabels;
}) {
  return (
    <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-dashboard-ink">
      <span>{labels.showing}</span>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label={labels.previousPage}
          className="h-7 gap-1 px-2 text-sm text-ldb-accent hover:text-ldb-accent-hover"
        >
          <LocalIcon name="arrow_left_24px.svg" size={14} /> {labels.previous}
        </Button>
        <span
          aria-label={labels.currentPage}
          aria-current="page"
          className="flex h-6 min-w-6 items-center justify-center rounded-sm bg-ldb-accent px-1 text-ldb-text-active"
        >
          {page}
        </span>
        <Button
          variant="ghost"
          size="sm"
          type="button"
          disabled={!rowCount || page * pageSize >= total}
          onClick={() => onPageChange(page + 1)}
          aria-label={labels.nextPage}
          className="h-7 gap-1 px-2 text-sm text-ldb-accent hover:text-ldb-accent-hover"
        >
          {labels.next} <LocalIcon name="arrow_right_24px.svg" size={14} />
        </Button>
      </div>
      <PageSizeSelector
        value={pageSize}
        onChange={onPageSizeChange}
        label={labels.rowsPerPage}
        options={pageSizeOptions}
      />
    </footer>
  );
}
