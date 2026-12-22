// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { test } from "node:test";
import { toLicense } from "../lib/licenses-data.ts";

test("maps backend licenses while rejecting malformed response fields", () => {
  const license = toLicense({
    id: "123",
    spdx_id: "MIT",
    risk: 2,
    active: false,
  });
  assert.equal(license.spdxId, "MIT");
  assert.equal(license.risk, 2);
  assert.equal(license.active, false);
  assert.throws(() => toLicense({ id: "", shortname: "MIT" }));
  assert.throws(() => toLicense({ id: "123", risk: "high" }));
  assert.throws(() => toLicense({ id: "123", shortname: 42 }));
});
