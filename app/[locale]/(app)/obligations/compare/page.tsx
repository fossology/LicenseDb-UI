// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { Suspense } from "react";
import { CompareObligationsPage } from "@/components/compare-obligations-page";

export default function CompareObligationsRoute() {
  return (
    <Suspense fallback={<div aria-busy="true" />}>
      <CompareObligationsPage />
    </Suspense>
  );
}
