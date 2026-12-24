// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { createContext, useContext, type ReactNode } from "react";

const ApiContext = createContext<string | null>(null);

export function ApiProvider({
  baseUrl,
  children,
}: {
  baseUrl: string;
  children: ReactNode;
}) {
  return <ApiContext.Provider value={baseUrl}>{children}</ApiContext.Provider>;
}

export function useApiUrl() {
  const baseUrl = useContext(ApiContext);
  if (baseUrl === null) throw new Error("Backend API provider is missing.");
  return baseUrl;
}
