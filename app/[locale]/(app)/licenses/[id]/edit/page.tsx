// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import { Suspense } from "react";
import { LicenseForm } from "@/components/license-form";
import { LicenseLoading } from "@/components/license-loading";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LicenseLoading edit />}>
      <EditLicense params={params} />
    </Suspense>
  );
}

async function EditLicense({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LicenseForm id={id} />;
}
