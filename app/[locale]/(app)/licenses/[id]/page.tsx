// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { Suspense } from "react";
import { LicenseDetails } from "@/components/license-details";
import { LicenseLoading } from "@/components/license-loading";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LicenseLoading edit={false} />}>
      <Details params={params} />
    </Suspense>
  );
}

async function Details({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LicenseDetails id={id} />;
}
