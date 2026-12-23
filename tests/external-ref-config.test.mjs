// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { test } from "node:test";
import { getLicenseExternalFields } from "../lib/external-ref-config.ts";

test("loads configured external fields and rejects invalid or unavailable config", async (t) => {
  let contents = `license:
  fields:
    - name: suffix
      type: string
      label: Suffix
      componentType: input
    - name: enabled
      type: boolean
      label: Enabled
      componentType: checkbox
`;
  t.mock.method(globalThis, "fetch", async () => new Response(contents));
  assert.deepEqual(await getLicenseExternalFields(), [
    { name: "suffix", type: "string", label: "Suffix", componentType: "input" },
    {
      name: "enabled",
      type: "boolean",
      label: "Enabled",
      componentType: "checkbox",
    },
  ]);
  contents =
    "license: {fields: [{name: bad, label: Bad, type: boolean, componentType: input}]}";
  await assert.rejects(
    getLicenseExternalFields(),
    /Invalid external reference field/,
  );
  contents = "license: {}";
  await assert.rejects(
    getLicenseExternalFields(),
    /Invalid external reference configuration/,
  );
});

test("resolves legacy component paths without importing configured modules", async (t) => {
  let contents = `license:
  fields:
    - name: acknowledgement
      type: string
      label: Acknowledgement
      formComponentPath: ../components/dynamic/textArea
      componentType: input
    - name: enabled
      type: boolean
      label: Enabled
      formComponentPath: ../components/dynamic/checkBox
      componentType: input
`;
  t.mock.method(globalThis, "fetch", async () => new Response(contents));
  assert.deepEqual(await getLicenseExternalFields(), [
    {
      name: "acknowledgement",
      type: "string",
      label: "Acknowledgement",
      componentType: "textarea",
    },
    {
      name: "enabled",
      type: "boolean",
      label: "Enabled",
      componentType: "checkbox",
    },
  ]);
  contents = contents.replace("../components/dynamic/textArea", "../unknown");
  await assert.rejects(
    getLicenseExternalFields(),
    /Invalid external reference field/,
  );
});
