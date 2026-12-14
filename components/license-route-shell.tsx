// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { getAuthOptions, isAuthConfigured } from "@/lib/auth";

export async function LicenseRouteShell({
  locale,
  children,
}: {
  locale: string;
  children: ReactNode;
}) {
  await connection();
  const authConfigured = isAuthConfigured();
  const session = authConfigured
    ? await getServerSession(getAuthOptions())
    : null;
  if (!session?.user?.id) redirect(`/${locale}/login`);

  return children;
}
