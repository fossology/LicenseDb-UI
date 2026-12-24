// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

const fields = [
  "id",
  "shortname",
  "fullname",
  "text",
  "url",
  "copyleft",
  "OSIapproved",
  "notes",
  "text_updatable",
  "active",
  "source",
  "spdx_id",
  "risk",
  "external_ref",
  "obligation_ids",
] as const;

const stringFields = [
  "shortname",
  "fullname",
  "text",
  "url",
  "notes",
  "source",
  "spdx_id",
] as const;
const booleanFields = [
  "copyleft",
  "OSIapproved",
  "text_updatable",
  "active",
] as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safeCsvColumn = "__licensedb_csv_safe_v1";

export type TransferLicense = {
  id?: string;
  shortname?: string;
  fullname?: string;
  text?: string;
  url?: string;
  copyleft?: boolean;
  OSIapproved?: boolean;
  notes?: string;
  text_updatable?: boolean;
  active?: boolean;
  source?: string;
  spdx_id?: string;
  risk?: number;
  external_ref?: Record<string, string>;
  obligation_ids?: string[];
};

export function validateLicenses(input: TransferLicense[]): TransferLicense[] {
  if (!Array.isArray(input) || input.length === 0)
    throw new Error("The file must contain at least one license.");

  return input.map((value, index) => {
    const invalid = () => {
      throw new Error(`Invalid license at row ${index + 1}.`);
    };
    if (!value || typeof value !== "object" || Array.isArray(value))
      return invalid();
    const record = value;
    if (
      Object.keys(record).some(
        (key) =>
          !fields.includes(key as (typeof fields)[number]) &&
          key !== "created_by" &&
          key !== "add_date",
      )
    )
      return invalid();
    for (const key of ["shortname", "text"] as const) {
      if (record.id == null || record[key] !== undefined) {
        if (typeof record[key] !== "string" || !record[key].trim())
          return invalid();
      }
    }
    for (const key of stringFields)
      if (record[key] != null && typeof record[key] !== "string")
        return invalid();
    for (const key of booleanFields)
      if (record[key] != null && typeof record[key] !== "boolean")
        return invalid();
    if (
      record.id != null &&
      (typeof record.id !== "string" || !uuid.test(record.id))
    )
      return invalid();
    if (
      record.risk != null &&
      (!Number.isInteger(record.risk) ||
        typeof record.risk !== "number" ||
        record.risk < 0 ||
        record.risk > 5)
    )
      return invalid();
    if (
      record.external_ref != null &&
      (typeof record.external_ref !== "object" ||
        Array.isArray(record.external_ref))
    )
      return invalid();
    if (
      record.obligation_ids != null &&
      (!Array.isArray(record.obligation_ids) ||
        !record.obligation_ids.every(
          (id) => typeof id === "string" && uuid.test(id),
        ))
    )
      return invalid();
    return Object.fromEntries(
      fields
        .filter((key) => key in record && record[key] !== undefined)
        .map((key) => [key, record[key]]),
    ) as TransferLicense;
  });
}

function csvEscape(value: TransferLicense[keyof TransferLicense]): string {
  let text =
    value == null
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  if (/^(?:'|[\t\r\n]| *[=+\-@])/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function licensesToCsv(licenses: TransferLicense[]): string {
  return [
    [...fields, safeCsvColumn].join(","),
    ...licenses.map((license) =>
      [...fields.map((field) => csvEscape(license[field])), "1"].join(","),
    ),
  ].join("\r\n");
}

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closedQuote = true;
      } else field += char;
    } else if (char === '"') {
      if (field || closedQuote) throw new Error("Invalid CSV quoting.");
      quoted = true;
    } else if (char === "," || char === "\r" || char === "\n") {
      row.push(field);
      field = "";
      closedQuote = false;
      if (char !== ",") {
        if (char === "\r" && text[i + 1] === "\n") i++;
        rows.push(row);
        row = [];
      }
    } else {
      if (closedQuote) throw new Error("Invalid CSV quoting.");
      field += char;
    }
  }
  if (quoted) throw new Error("Unterminated CSV field.");
  if (field || row.length || closedQuote) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function licensesFromCsv(text: string): TransferLicense[] {
  const [headers, ...rows] = csvRows(text.replace(/^\uFEFF/, ""));
  const safeIndex = headers?.indexOf(safeCsvColumn) ?? -1;
  if (
    !headers ||
    !rows.length ||
    new Set(headers).size !== headers.length ||
    headers.some(
      (header) =>
        header !== safeCsvColumn &&
        !fields.includes(header as (typeof fields)[number]),
    )
  )
    throw new Error("Invalid CSV headers.");
  const records = rows.map((row) => {
    if (row.length !== headers.length) throw new Error("Invalid CSV row.");
    if (safeIndex !== -1 && row[safeIndex] !== "1")
      throw new Error("Invalid safe CSV marker.");
    const record: Partial<
      Record<
        (typeof fields)[number],
        string | number | boolean | Record<string, string> | string[]
      >
    > = {};
    headers.forEach((key, index) => {
      if (key === safeCsvColumn) return;
      const field = key as (typeof fields)[number];
      const value =
        safeIndex !== -1 && /^'(?:'|[\t\r\n]| *[=+\-@])/.test(row[index])
          ? row[index].slice(1)
          : row[index];
      if (!value && !stringFields.some((item) => item === key)) return;
      if (booleanFields.some((item) => item === key)) {
        if (value !== "true" && value !== "false")
          throw new Error("Invalid CSV boolean.");
        record[field] = value === "true";
      } else if (key === "risk") {
        if (!/^[0-5]$/.test(value)) throw new Error("Invalid CSV risk.");
        record[field] = Number(value);
      } else if (key === "external_ref" || key === "obligation_ids") {
        record[field] = JSON.parse(value);
      } else record[field] = value;
    });
    return record;
  });
  return validateLicenses(records as TransferLicense[]);
}
