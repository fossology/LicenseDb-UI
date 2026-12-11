// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { test } from "node:test";
import { selectLicenses } from "../lib/license-search.ts";

test("risk filtering and sorting happen before pagination", () => {
  const licenses = [
    { id: "a", risk: 5 },
    { id: "b", risk: 2 },
    { id: "c", risk: 5 },
    { id: "d", risk: 3 },
  ];
  const result = selectLicenses(licenses, {
    risks: [2, 5],
    sortByRisk: true,
    descending: false,
    page: 2,
    limit: 2,
  });
  assert.deepEqual(result, { data: [{ id: "c", risk: 5 }], resourceCount: 3 });
  assert.equal(licenses[0].id, "a");
});

test("descending risk sorting keeps missing risks last", () => {
  const result = selectLicenses([{ risk: null }, { risk: 2 }, { risk: 5 }], {
    risks: [],
    sortByRisk: true,
    descending: true,
    page: 1,
    limit: 10,
  });
  assert.deepEqual(
    result.data.map((item) => item.risk),
    [5, 2, null],
  );
});
