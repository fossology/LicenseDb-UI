// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import { ActionButton } from "@/components/ui/action-button";
import { LocalIcon, type LocalIconName } from "@/components/ui/local-icon";

export function ComparisonSelector({
  icon,
  prompt,
  action,
  onSelect,
}: {
  icon: LocalIconName;
  prompt: string;
  action: string;
  onSelect: () => void;
}) {
  return (
    <section className="flex min-h-40 flex-1 flex-col items-center justify-center border border-dashed border-dashboard-border bg-license-surface px-4 py-4 text-center">
      <LocalIcon
        name={icon}
        size={32}
        className="mb-2 brightness-0 opacity-60"
      />
      <p className="mb-2 text-base text-ldb-dark">{prompt}</p>
      <ActionButton type="button" onClick={onSelect}>
        {action}
      </ActionButton>
    </section>
  );
}
