// SPDX-FileCopyrightText: 2026 Siemens AG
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
];
const booleanFields = ["copyleft", "OSIapproved", "text_updatable", "active"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TransferLicense = Record<string, unknown>;

export function validateLicenses(input: unknown): TransferLicense[] {
  if (!Array.isArray(input) || input.length === 0)
    throw new Error("The file must contain at least one license.");

  return input.map((value: unknown, index) => {
    const invalid = () => {
      throw new Error(`Invalid license at row ${index + 1}.`);
    };
    if (!value || typeof value !== "object" || Array.isArray(value))
      return invalid();
    const record = value as Record<string, unknown>;
    if (
      Object.keys(record).some(
        (key) =>
          !fields.includes(key as (typeof fields)[number]) &&
          key !== "created_by" &&
          key !== "add_date",
      )
    )
      return invalid();
    if (
      typeof record.shortname !== "string" ||
      !record.shortname.trim() ||
      typeof record.text !== "string" ||
      !record.text.trim()
    )
      return invalid();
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
          (id: unknown) => typeof id === "string" && uuid.test(id),
        ))
    )
      return invalid();
    return Object.fromEntries(
      fields.filter((key) => key in record).map((key) => [key, record[key]]),
    );
  });
}

function csvEscape(value: unknown): string {
  const text =
    value == null
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function licensesToCsv(licenses: TransferLicense[]): string {
  return [
    fields.join(","),
    ...licenses.map((license) =>
      fields.map((field) => csvEscape(license[field])).join(","),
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
  if (
    !headers ||
    !rows.length ||
    new Set(headers).size !== headers.length ||
    headers.some(
      (header) => !fields.includes(header as (typeof fields)[number]),
    )
  )
    throw new Error("Invalid CSV headers.");
  const records = rows.map((row) => {
    if (row.length !== headers.length) throw new Error("Invalid CSV row.");
    const record: TransferLicense = {};
    headers.forEach((key, index) => {
      const value = row[index];
      if (!value && !stringFields.includes(key)) return;
      if (booleanFields.includes(key)) {
        if (value !== "true" && value !== "false")
          throw new Error("Invalid CSV boolean.");
        record[key] = value === "true";
      } else if (key === "risk") {
        if (!/^[0-5]$/.test(value)) throw new Error("Invalid CSV risk.");
        record[key] = Number(value);
      } else if (key === "external_ref" || key === "obligation_ids") {
        record[key] = JSON.parse(value);
      } else record[key] = value;
    });
    return record;
  });
  return validateLicenses(records);
}
