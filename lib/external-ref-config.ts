// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { load } from "js-yaml";

export type ExternalRefField = {
  name: string;
  label: string;
  type: "string" | "boolean" | "int";
  componentType: "input" | "textarea" | "checkbox";
};

function getComponentType(
  path: unknown,
  componentType: unknown,
): ExternalRefField["componentType"] {
  if (path !== undefined) {
    let legacyComponent: ExternalRefField["componentType"];
    switch (path) {
      case "../components/dynamic/inputField":
        legacyComponent = "input";
        break;
      case "../components/dynamic/textArea":
        legacyComponent = "textarea";
        break;
      case "../components/dynamic/checkBox":
        legacyComponent = "checkbox";
        break;
      default:
        throw new Error("Invalid external reference field.");
    }
    return componentType === "checkbox" ? "checkbox" : legacyComponent;
  }
  if (
    componentType === "input" ||
    componentType === "textarea" ||
    componentType === "checkbox"
  )
    return componentType;
  throw new Error("Invalid external reference field.");
}

export async function getLicenseExternalFields(): Promise<ExternalRefField[]> {
  const response = await fetch("/externalRef.yaml", { cache: "no-store" });
  if (!response.ok)
    throw new Error("Unable to load external reference configuration.");
  const config: unknown = load(await response.text());
  if (
    !config ||
    typeof config !== "object" ||
    !("license" in config) ||
    !config.license ||
    typeof config.license !== "object" ||
    !("fields" in config.license) ||
    !Array.isArray(config.license.fields)
  )
    throw new Error("Invalid external reference configuration.");
  const fields: ExternalRefField[] = [];
  for (const field of config.license.fields) {
    if (
      !field ||
      typeof field !== "object" ||
      typeof field.name !== "string" ||
      !field.name.trim() ||
      typeof field.label !== "string" ||
      !field.label.trim() ||
      !["string", "boolean", "int"].includes(field.type) ||
      fields.some((existing) => existing.name === field.name)
    )
      throw new Error("Invalid external reference field.");
    const componentType = getComponentType(
      field.formComponentPath,
      field.componentType,
    );
    if ((field.type === "boolean") !== (componentType === "checkbox"))
      throw new Error("Invalid external reference field.");
    fields.push({
      name: field.name,
      label: field.label,
      type: field.type,
      componentType,
    });
  }
  return fields;
}
