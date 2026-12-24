// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { ObligationSettingsSection } from "@/components/obligation-settings-section";
import { Notice } from "@/components/ui/notice";
import {
  changeObligationSetting,
  getObligationSettings,
} from "@/lib/obligations-client";
import type { SettingKind } from "@/types/obligations";

export function ObligationSettingsPage() {
  const t = useTranslations("ObligationSettings");
  const baseUrl = useObligationApiUrl();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["obligation-settings"],
    queryFn: () => getObligationSettings(baseUrl),
  });
  const mutation = useMutation({
    mutationFn: ({
      method,
      kind,
      value,
      color,
    }: {
      method: "POST" | "DELETE";
      kind: SettingKind;
      value: string;
      color?: string;
    }) => changeObligationSetting(baseUrl, method, kind, value, color),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["obligation-settings"] });
    },
  });
  if (query.isLoading) return <div className="p-8">{t("loading")}</div>;
  if (query.isError || !query.data)
    return (
      <div role="alert" className="p-8 text-destructive">
        {t("unavailable")}
      </div>
    );
  const last = mutation.variables;
  const kindName =
    last?.kind === "type"
      ? t("typeName")
      : last?.kind === "category"
        ? t("categoryName")
        : t("classificationName");
  const kindPlural =
    last?.kind === "type"
      ? t("typeNamePlural")
      : last?.kind === "category"
        ? t("categoryNamePlural")
        : t("classificationNamePlural");
  return (
    <div className="min-h-svh bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 items-center border-b border-dashboard-header-border pt-2 pl-12 md:pl-0">
        <h1 className="min-w-0 break-words text-2xl font-semibold text-dashboard-heading">
          {t("title")}
        </h1>
      </header>
      <div className="px-8 py-5">
        {last && (mutation.isError || mutation.isSuccess) && (
          <Notice
            kind={mutation.isError ? "error" : "success"}
            title={
              mutation.isError
                ? t(
                    last.method === "POST"
                      ? "createErrorTitle"
                      : "removeErrorTitle",
                    { kind: kindName },
                  )
                : t(last.method === "POST" ? "createdTitle" : "removedTitle", {
                    kind: kindName,
                  })
            }
            description={
              mutation.isError
                ? t(
                    last.method === "POST"
                      ? "createErrorDescription"
                      : "removeErrorDescription",
                    { value: last.value },
                  )
                : t(
                    last.method === "POST"
                      ? "createdDescription"
                      : "removedDescription",
                    { value: last.value, kind: kindPlural },
                  )
            }
            closeLabel={t("closeNotice")}
            onClose={() => mutation.reset()}
          />
        )}
        <div className="grid gap-4">
          {(["type", "category", "classification"] as const).map((kind) => (
            <ObligationSettingsSection
              key={kind}
              kind={kind}
              items={query.data[kind]}
              pending={mutation.isPending}
              onAdd={(value, color, onSuccess) =>
                mutation.mutate(
                  {
                    method: "POST",
                    kind,
                    value: value.trim().toUpperCase(),
                    color,
                  },
                  { onSuccess },
                )
              }
              onRemove={(value) =>
                mutation.mutate({ method: "DELETE", kind, value })
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}
