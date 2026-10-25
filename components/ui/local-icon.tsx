// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

import Image from "next/image";

export type LocalIconName =
  | "alert_warning_outline.svg"
  | "alert_success_outline.svg"
  | "arrow_left_24px.svg"
  | "arrow_right_24px.svg"
  | "chevron_down_24px.svg"
  | "chevron_left_24px.svg"
  | "chevron_right_24px.svg"
  | "clients_outline.svg"
  | "close_24px.svg"
  | "delete_24px.svg"
  | "edit_24px.svg"
  | "export_24px_login.svg"
  | "filter_24px.svg"
  | "clients_fill.svg"
  | "dashboard_outline.svg"
  | "dashboard_fill.svg"
  | "file_24px.svg"
  | "history_24px.svg"
  | "import_24px.svg"
  | "licenses_outline.svg"
  | "licenses_fill.svg"
  | "login_24px.svg"
  | "logout_24px.svg"
  | "obligations_outline.svg"
  | "obligations_fill.svg"
  | "plus_24px.svg"
  | "search_24px.svg"
  | "sidebar_close.svg"
  | "sidebar_open.svg"
  | "user_outline.svg"
  | "user_fill.svg";

export function LocalIcon({
  name,
  size = 16,
  className,
}: {
  name: LocalIconName;
  size?: number;
  className?: string;
}) {
  const iconSize = Math.round(size * 1.1);

  return (
    <Image
      src={`/icons/${name}`}
      alt=""
      aria-hidden="true"
      width={iconSize}
      height={iconSize}
      unoptimized
      draggable={false}
      className={className}
      style={{ width: iconSize, height: iconSize }}
    />
  );
}
