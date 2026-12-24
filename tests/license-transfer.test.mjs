// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  licensesFromCsv,
  licensesToCsv,
  validateLicenses,
} from "../lib/license-transfer.ts";

test("CSV preserves transferable fields, quoted text and nested data", () => {
  const licenses = [
    {
      id: "f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
      shortname: "Example",
      fullname: "Example, Inc.",
      text: 'First line\n"Second line"',
      risk: 0,
      active: false,
      external_ref: { website: "https://example.test/a,b" },
      obligation_ids: ["f81d4fae-7dec-11d0-a765-00a0c91e6bf6"],
    },
  ];
  const roundTrip = licensesFromCsv(licensesToCsv(licenses));
  assert.equal(roundTrip[0].text, licenses[0].text);
  assert.equal(roundTrip[0].id, licenses[0].id);
  assert.equal(roundTrip[0].risk, 0);
  assert.equal(roundTrip[0].active, false);
  assert.deepEqual(roundTrip[0].external_ref, licenses[0].external_ref);
  assert.deepEqual(roundTrip[0].obligation_ids, licenses[0].obligation_ids);
});

test("rejects malformed or invalid rows rather than silently discarding them", () => {
  assert.throws(() => licensesFromCsv('shortname,text\nMIT,"unterminated'));
  assert.throws(() => licensesFromCsv("shortname,text,active\nMIT,text,maybe"));
  assert.throws(() => licensesFromCsv("shortname,text\nMIT,text,extra"));
  assert.throws(() =>
    validateLicenses([
      { shortname: "MIT", text: "ok" },
      { shortname: "", text: "bad" },
    ]),
  );
  assert.throws(() =>
    validateLicenses([{ shortname: "MIT", text: "ok", risk: 9 }]),
  );
});

test("allows partial updates with IDs while preserving supplied fields", () => {
  const id = "f81d4fae-7dec-11d0-a765-00a0c91e6bf6";
  const update = { id, notes: "", active: false, risk: 0 };
  assert.deepEqual(validateLicenses([update]), [update]);
  assert.deepEqual(
    validateLicenses([
      { ...update, shortname: undefined, text: undefined, url: undefined },
    ]),
    [update],
  );
  assert.deepEqual(licensesFromCsv(`id,notes,active,risk\n${id},,false,0`), [
    update,
  ]);
  assert.throws(() => validateLicenses([{ id, text: "" }]));
  assert.throws(() => validateLicenses([{ id, active: "false" }]));
  assert.throws(() => validateLicenses([{ notes: "new" }]));
  assert.throws(() => validateLicenses([{ shortname: "new" }]));
  assert.throws(() =>
    validateLicenses([{ shortname: "new", text: undefined }]),
  );
});

test("native JSON export metadata is accepted without dropping transferable data", () => {
  const [license] = validateLicenses([
    {
      shortname: "MIT",
      text: "text",
      created_by: {},
      add_date: "2026-01-01",
      external_ref: { ref: "x" },
    },
  ]);
  assert.deepEqual(license, {
    shortname: "MIT",
    text: "text",
    external_ref: { ref: "x" },
  });
});

test("CSV protects formulas and preserves original text when reimported", () => {
  const licenses = [
    { shortname: "=1+1", text: "'original" },
    { shortname: "  +formula", text: "\t@formula" },
  ];
  const csv = licensesToCsv(licenses);
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'  \+formula/);
  assert.match(csv, /'\t@formula/);
  const roundTrip = licensesFromCsv(csv);
  assert.deepEqual(
    roundTrip.map(({ shortname, text }) => ({ shortname, text })),
    licenses,
  );
  assert.equal(
    licensesFromCsv("shortname,text\n'original,text")[0].shortname,
    "'original",
  );
});
