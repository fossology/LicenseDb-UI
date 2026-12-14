// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";

export function DataTable<TData>({
  data,
  columns,
  sorting,
  getRowId,
  emptyMessage,
  tableClassName,
}: {
  data: TData[];
  columns: ColumnDef<TData>[];
  sorting: SortingState;
  getRowId: (row: TData) => string;
  emptyMessage: string;
  tableClassName?: string;
}) {
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    renderFallbackValue: "-",
  });
  const rows = table.getRowModel().rows;
  return (
    <div className="overflow-x-auto rounded-sm border border-dashboard-border bg-white">
      <table
        className={`w-full table-fixed text-left text-base ${tableClassName ?? ""}`}
      >
        <thead className="bg-muted text-dashboard-ink">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id} scope="col" className="px-4 py-3">
                  {header.isPlaceholder
                    ? null
                    : flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-dashboard-divider">
          {rows.length ? (
            rows.map((row) => (
              <tr key={row.id} className="text-dashboard-row">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={table.getVisibleLeafColumns().length}
                className="px-4 py-8 text-center text-dashboard-muted"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
