// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

test("license details display configured external values and obligation IDs", async () => {
  const require = createRequire(import.meta.url);
  const source = await readFile(
    new URL("../components/license-details.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  let similarProps;
  let destination;
  runInNewContext(outputText, {
    exports,
    URLSearchParams,
    require(name) {
      if (name === "next-intl") return { useTranslations: () => (key) => key };
      if (name === "@tanstack/react-query")
        return {
          useQuery: ({ queryKey }) =>
            queryKey[0] === "license"
              ? {
                  data: {
                    id: "1",
                    text: "license text",
                    obligationIds: ["obligation-id"],
                    externalRef: { suffix: "custom" },
                  },
                }
              : { data: [{ name: "suffix", label: "Suffix" }] },
        };
      if (name === "@/components/license-api-provider")
        return { useLicenseApiUrl: () => "" };
      if (name === "@/components/license-loading")
        return { LicenseLoading: () => null };
      if (name === "@/components/license-status")
        return { LicenseStatus: () => null };
      if (name === "@/components/similar-licenses")
        return {
          SimilarLicenses: (props) => {
            similarProps = props;
            return createElement("div", null, "similar results");
          },
        };
      if (name === "@/components/ui/local-icon")
        return { LocalIcon: () => null };
      if (name === "@/components/ui/button")
        return {
          Button: ({ children }) => createElement("button", null, children),
        };
      if (name === "@/i18n/navigation")
        return {
          Link: ({ children }) => createElement("a", null, children),
          useRouter: () => ({ push: (url) => (destination = url) }),
        };
      if (
        name === "@/lib/licenses-client" ||
        name === "@/lib/external-ref-config"
      )
        return {};
      return require(name);
    },
  });
  const html = renderToStaticMarkup(
    createElement(exports.LicenseDetails, { id: "1" }),
  );
  assert.match(html, /obligation-id/);
  assert.match(html, /Suffix/);
  assert.match(html, /custom/);
  assert.match(html, /similar results/);
  assert.equal(similarProps.text, "license text");
  assert.equal(similarProps.currentId, "1");
  similarProps.onCompare("match/2");
  assert.equal(destination, "/licenses/compare?first=1&second=match%2F2");
});
