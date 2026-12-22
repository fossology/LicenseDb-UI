// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-FileContributor: Shatakshi Tiwari <shatakshi.tiwari@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function TwoColumnLayout({
  first,
  second,
  className,
  columnClassName,
}: {
  first: ReactNode;
  second: ReactNode;
  className?: string;
  columnClassName?: string;
}) {
  return (
    <div className={cn("grid w-full gap-6 md:grid-cols-2 md:gap-0", className)}>
      <div className={cn("min-w-0 md:pr-5", columnClassName)}>{first}</div>
      <div
        className={cn(
          "min-w-0 md:border-l md:border-dashboard-border md:pl-5",
          columnClassName,
        )}
      >
        {second}
      </div>
    </div>
  );
}
