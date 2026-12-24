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
    created_by: { id: "user-1", user_name: "author", display_name: "Author" },
    add_date: "2026-01-01T00:00:00Z",
  });
  assert.equal(license.spdxId, "MIT");
  assert.equal(license.risk, 2);
  assert.equal(license.active, false);
  assert.equal(license.createdBy, "Author (user-1)");
  assert.equal(license.addDate, "2026-01-01T00:00:00Z");
  assert.equal(
    toLicense({ id: "123", created_by: { user_name: "author" } }).createdBy,
    "author",
  );
  assert.throws(() => toLicense({ id: "", shortname: "MIT" }));
  assert.throws(() => toLicense({ id: "123", risk: "high" }));
  assert.throws(() => toLicense({ id: "123", shortname: 42 }));
  assert.throws(() => toLicense({ id: "123", created_by: { user_name: 42 } }));
  assert.throws(() => toLicense({ id: "123", add_date: 42 }));
});
