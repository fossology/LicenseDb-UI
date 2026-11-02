// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { test } from "node:test";
import { classificationClass } from "../lib/obligation-styles.ts";

test("classification badges use the same palette regardless of case", () => {
  for (const classification of ["green", "yellow", "orange", "red"]) {
    assert.equal(
      classificationClass(classification),
      classificationClass(classification.toUpperCase()),
    );
    assert.match(
      classificationClass(classification),
      new RegExp(`bg-obligation-classification-${classification}`),
    );
  }
});

test("unrecognized classifications use a neutral outlined badge", () => {
  assert.match(classificationClass("custom"), /border-dashboard-border/);
});
