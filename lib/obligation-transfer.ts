// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type { ObligationPayload } from "@/types/obligations";

export type TransferObligation = Omit<
  ObligationPayload,
  "comment" | "active" | "text_updatable"
> & {
  id?: string;
  comment?: string | null;
  active?: boolean;
  text_updatable?: boolean;
};

const fields = [
  "id",
  "topic",
  "type",
  "text",
  "classification",
  "category",
  "comment",
  "active",
  "text_updatable",
  "license_ids",
  "external_ref",
] as const;
const safeColumn = "__licensedb_csv_safe_v1";

export class ObligationImportValidationError extends Error {
  readonly code: "empty" | "invalidRow";
  readonly row?: number;

  constructor(code: "empty" | "invalidRow", row?: number) {
    super(
      code === "empty"
        ? "No obligations in file."
        : `Invalid obligation at row ${row}.`,
    );
    this.name = "ObligationImportValidationError";
    this.code = code;
    this.row = row;
  }
}

export function validateObligations(
  items: TransferObligation[],
): TransferObligation[] {
  if (!Array.isArray(items)) throw new Error("Invalid obligation list.");
  if (!items.length) throw new ObligationImportValidationError("empty");
  return items.map((item, index) => {
    const invalid = () => {
      throw new ObligationImportValidationError("invalidRow", index + 1);
    };
    if (!item || typeof item !== "object" || Array.isArray(item))
      return invalid();
    if (Object.keys(item).some((key) => !fields.some((field) => field === key)))
      return invalid();
    if (
      typeof item.topic !== "string" ||
      !item.topic.trim() ||
      typeof item.type !== "string" ||
      !item.type.trim() ||
      typeof item.text !== "string" ||
      !item.text.trim() ||
      typeof item.classification !== "string" ||
      !item.classification.trim() ||
      typeof item.category !== "string" ||
      !item.category.trim() ||
      (item.comment != null && typeof item.comment !== "string") ||
      (item.active != null && typeof item.active !== "boolean") ||
      (item.text_updatable != null &&
        typeof item.text_updatable !== "boolean") ||
      !Array.isArray(item.license_ids) ||
      !item.license_ids.every(
        (id) => typeof id === "string" && id.trim().length > 0,
      ) ||
      (item.id != null && (typeof item.id !== "string" || !item.id.trim()))
    )
      return invalid();
    if (
      item.external_ref === null ||
      (item.external_ref !== undefined &&
        (typeof item.external_ref !== "object" ||
          Array.isArray(item.external_ref) ||
          Object.keys(item.external_ref).some(
            (key) =>
              key !== "obligation_explanation" && key !== "obligation_suffix",
          ) ||
          (item.external_ref.obligation_explanation != null &&
            typeof item.external_ref.obligation_explanation !== "string") ||
          (item.external_ref.obligation_suffix != null &&
            typeof item.external_ref.obligation_suffix !== "string")))
    )
      return invalid();
    return item;
  });
}

function escapeCsv(value: string) {
  const safe = /^(?:'|[\t\r\n]| *[=+\-@])/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function obligationsToCsv(items: TransferObligation[]) {
  return [
    [...fields, safeColumn].join(","),
    ...items.map((item) =>
      [
        ...fields.map((field) => {
          const value = item[field];
          return escapeCsv(
            value == null
              ? ""
              : typeof value === "object"
                ? JSON.stringify(value)
                : String(value),
          );
        }),
        item.comment === null ? "1:comment-null" : "1",
      ].join(","),
    ),
  ].join("\r\n");
}

function csvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closed = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else field += char;
    } else if (char === '"') {
      if (field || closed) throw new Error("Invalid CSV quoting.");
      quoted = true;
    } else if (char === "," || char === "\r" || char === "\n") {
      row.push(field);
      field = "";
      closed = false;
      if (char !== ",") {
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        rows.push(row);
        row = [];
      }
    } else {
      if (closed) throw new Error("Invalid CSV quoting.");
      field += char;
    }
  }
  if (quoted) throw new Error("Unterminated CSV field.");
  if (field || row.length || closed) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function obligationsFromCsv(text: string): TransferObligation[] {
  const [headers, ...rows] = csvRows(text.replace(/^\uFEFF/, ""));
  if (
    !headers ||
    !rows.length ||
    new Set(headers).size !== headers.length ||
    headers.some(
      (header) =>
        header !== safeColumn && !fields.some((field) => field === header),
    )
  )
    throw new Error("Invalid CSV headers.");
  const safeIndex = headers.indexOf(safeColumn);
  const items = rows.map((row) => {
    if (
      row.length !== headers.length ||
      (safeIndex !== -1 &&
        row[safeIndex] !== "1" &&
        row[safeIndex] !== "1:comment-null")
    )
      throw new Error("Invalid CSV row.");
    if (
      safeIndex !== -1 &&
      row[safeIndex] === "1:comment-null" &&
      (headers.indexOf("comment") === -1 ||
        row[headers.indexOf("comment")] !== "")
    )
      throw new Error("Invalid CSV null marker.");
    function value(key: string) {
      const index = headers.indexOf(key);
      const cell = index < 0 ? "" : row[index];
      return safeIndex !== -1 && /^'(?:'|[\t\r\n]| *[=+\-@])/.test(cell)
        ? cell.slice(1)
        : cell;
    }
    function boolean(key: string, fallback: boolean) {
      const raw = value(key).trim().toLowerCase();
      if (!raw) return fallback;
      if (raw !== "true" && raw !== "false")
        throw new Error("Invalid CSV boolean.");
      return raw === "true";
    }
    const licenses = value("license_ids");
    const external = value("external_ref");
    const id = value("id");
    return {
      ...(id ? { id } : {}),
      topic: value("topic"),
      type: value("type"),
      text: value("text"),
      classification: value("classification"),
      category: value("category"),
      comment:
        safeIndex !== -1 && row[safeIndex] === "1:comment-null"
          ? null
          : value("comment"),
      active: boolean("active", true),
      text_updatable: boolean("text_updatable", false),
      license_ids: licenses
        ? licenses.startsWith("[")
          ? (JSON.parse(licenses) as string[])
          : licenses
              .split(";")
              .map((id) => id.trim())
              .filter(Boolean)
        : [],
      ...(external
        ? {
            external_ref: JSON.parse(
              external,
            ) as ObligationPayload["external_ref"],
          }
        : {}),
    };
  });
  return validateObligations(items);
}
