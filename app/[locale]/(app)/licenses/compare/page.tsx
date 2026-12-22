// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { Suspense } from "react";
import { CompareLicensesPage } from "@/components/compare-licenses-page";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh" aria-busy="true" />}>
      <CompareLicensesPage />
    </Suspense>
  );
}
