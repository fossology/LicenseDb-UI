// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { createContext, useContext, type ReactNode } from "react";

const LicenseApiContext = createContext<string | null>(null);

export function LicenseApiProvider({
  baseUrl,
  children,
}: {
  baseUrl: string;
  children: ReactNode;
}) {
  return (
    <LicenseApiContext.Provider value={baseUrl}>
      {children}
    </LicenseApiContext.Provider>
  );
}

export function useLicenseApiUrl() {
  const baseUrl = useContext(LicenseApiContext);
  if (baseUrl === null) throw new Error("License API provider is missing.");
  return baseUrl;
}
