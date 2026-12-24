// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { Button } from "@/components/ui/button";
import { cn } from "cn";

export function Notice({
  kind,
  title,
  description,
  closeLabel,
  onClose,
}: {
  kind: "success" | "error";
  title: string;
  description: string;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "fixed top-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] items-start gap-3 rounded-sm px-4 py-3 text-sm shadow-md",
        kind === "success"
          ? "bg-[#e8f5e9] text-[#1b5e20]"
          : "bg-[#ffebee] text-[#b71c1c]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
          kind === "success" ? "bg-[#2e7d32]" : "bg-[#d32f2f]",
        )}
      >
        {kind === "success" ? "\u2713" : "!"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="mt-1 break-words">{description}</p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={closeLabel}
        onClick={onClose}
        className="-mt-1 -mr-1 text-current"
      >
        <span aria-hidden="true" className="text-xl leading-none">
          &times;
        </span>
      </Button>
    </div>
  );
}
