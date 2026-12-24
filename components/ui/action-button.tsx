// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import type { ComponentProps } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type ActionButtonProps = Omit<
  ComponentProps<typeof Button>,
  "variant" | "size"
> & {
  variant?: "primary" | "outline" | "destructive";
};

export function ActionButton({
  variant = "primary",
  className,
  ...props
}: ActionButtonProps) {
  return (
    <Button
      {...props}
      size="sm"
      variant={variant === "outline" ? "outline" : "default"}
      className={cn(
        "h-10 rounded-sm px-4 text-sm",
        variant === "primary" && "bg-ldb-light text-white hover:bg-ldb-hover",
        variant === "outline" &&
          "border-ldb-light text-ldb-light hover:bg-license-accent-soft hover:text-ldb-hover",
        variant === "destructive" &&
          "bg-license-risk-red text-white hover:bg-license-error",
        className,
      )}
    />
  );
}
