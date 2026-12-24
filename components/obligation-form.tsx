// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useObligationApiUrl } from "@/components/obligation-api-provider";
import { ObligationSimilarity } from "@/components/obligation-similarity";
import { ActionButton } from "@/components/ui/action-button";
import {
  getLicensePreviews,
  getObligation,
  getObligationSettings,
  saveObligation,
} from "@/lib/obligations-client";
import type { ObligationPayload } from "@/types/obligations";

const control =
  "min-h-10 w-full min-w-0 rounded border border-dashboard-input-border bg-white px-3 text-sm font-normal text-dashboard-ink outline-none focus:border-ldb-focus focus:ring-2 focus:ring-ldb-focus/15 disabled:bg-dashboard-border";
const label = "grid min-w-0 content-start gap-2 text-sm font-medium";

export function ObligationForm({ id }: { id?: string }) {
  const t = useTranslations("ObligationForm");
  const baseUrl = useObligationApiUrl();
  const router = useRouter();
  const client = useQueryClient();
  const [text, setText] = useState<string | null>(null);
  const item = useQuery({
    queryKey: ["obligation", id],
    queryFn: () => getObligation(baseUrl, id!),
    enabled: Boolean(id),
  });
  const options = useQuery({
    queryKey: ["obligation-settings"],
    queryFn: () => getObligationSettings(baseUrl),
  });
  const licenses = useQuery({
    queryKey: ["obligation-license-previews"],
    queryFn: () => getLicensePreviews(baseUrl),
    enabled: !id,
  });
  const mutation = useMutation({
    mutationFn: (payload: ObligationPayload) =>
      saveObligation(baseUrl, id, payload),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["obligations"] }),
        client.invalidateQueries({ queryKey: ["obligation"] }),
      ]);
      router.push(
        id ? `/obligations/${encodeURIComponent(id)}` : "/obligations",
      );
    },
  });
  if (
    (id && item.isLoading) ||
    options.isLoading ||
    (!id && licenses.isLoading)
  )
    return <div className="p-8">{t("loading")}</div>;
  if (
    (id && (item.isError || !item.data)) ||
    options.isError ||
    !options.data ||
    (!id && licenses.isError)
  )
    return (
      <div role="alert" className="p-8 text-destructive">
        {t("unavailable")}
      </div>
    );
  const obligation = item.data;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const data = new FormData(event.currentTarget);
    const license = String(data.get("license_id") ?? "");
    mutation.mutate({
      topic: String(data.get("topic") ?? "").trim(),
      type: String(data.get("type") ?? ""),
      text: String(data.get("text") ?? ""),
      classification: String(data.get("classification") ?? ""),
      category: String(data.get("category") ?? ""),
      comment:
        obligation?.comment === null && !data.get("comment")
          ? null
          : String(data.get("comment") ?? ""),
      active: data.has("active"),
      text_updatable: data.has("text_updatable"),
      license_ids: obligation?.license_ids ?? (license ? [license] : []),
      ...(id ? { external_ref: obligation?.external_ref ?? {} } : {}),
    });
  }
  const required = (
    <span aria-hidden="true" className="ml-0.5 text-license-error">
      *
    </span>
  );
  const commentsField = (
    <label className={label}>
      {t("comments")}
      <textarea
        className={`${control} min-h-10 resize-y py-2`}
        name="comment"
        placeholder={t("commentsPlaceholder")}
        rows={1}
        defaultValue={obligation?.comment ?? ""}
      />
    </label>
  );
  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-white text-dashboard-ink">
      <header className="mx-8 flex min-h-16 shrink-0 items-center border-b border-dashboard-header-border py-2 pl-12 md:pl-0">
        <div>
          <h1 className="text-2xl font-semibold text-dashboard-heading">
            {id ? obligation?.topic : t("addTitle")}
          </h1>
          {id && (
            <p className="mt-0.5 text-sm text-dashboard-input-text">
              <Link
                href="/obligations"
                className="text-ldb-light hover:underline"
              >
                {t("list")}
              </Link>
              {" / "}
              {obligation?.topic}
            </p>
          )}
        </div>
      </header>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <fieldset
          disabled={mutation.isPending}
          className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-8 md:grid-cols-2"
        >
          <div className="grid content-start gap-4">
            <label className={label}>
              <span>
                {t("topic")}
                {required}
              </span>
              <input
                className={control}
                name="topic"
                required
                placeholder={t("topicPlaceholder")}
                readOnly={Boolean(id)}
                defaultValue={obligation?.topic}
              />
              {id && (
                <span className="text-sm text-dashboard-muted">
                  {t("topicReadOnly")}
                </span>
              )}
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>
                <span>
                  {t("classification")}
                  {required}
                </span>
                <select
                  className={control}
                  name="classification"
                  required
                  defaultValue={obligation?.classification ?? ""}
                >
                  <option value="" disabled>
                    {t("selectClassification")}
                  </option>
                  {options.data.classification.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value}
                    </option>
                  ))}
                </select>
              </label>
              <label className={label}>
                <span>
                  {t("category")}
                  {required}
                </span>
                <select
                  className={control}
                  name="category"
                  required
                  defaultValue={obligation?.category ?? ""}
                >
                  <option value="" disabled>
                    {t("selectCategory")}
                  </option>
                  {options.data.category.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className={label}>
              <span>
                {t("type")}
                {required}
              </span>
              <select
                className={control}
                name="type"
                required
                defaultValue={obligation?.type ?? ""}
              >
                <option value="" disabled>
                  {t("selectType")}
                </option>
                {options.data.type.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value}
                  </option>
                ))}
              </select>
            </label>
            {id ? (
              <div className={label}>
                <span>{t("associatedLicenses")}</span>
                <p className="min-h-10 rounded border border-dashboard-input-border px-3 py-2 font-normal break-all">
                  {obligation?.license_ids?.join(", ") || t("notAvailable")}
                </p>
              </div>
            ) : (
              commentsField
            )}
            <fieldset className="flex flex-wrap gap-4 text-sm">
              <legend className="mb-2 font-medium">{t("status")}</legend>
              <label>
                <input
                  type="checkbox"
                  name="text_updatable"
                  className="accent-ldb-light"
                  defaultChecked={obligation?.text_updatable}
                />{" "}
                {t("textUpdatable")}
              </label>
              <label>
                <input
                  type="checkbox"
                  name="active"
                  className="accent-ldb-light"
                  defaultChecked={obligation?.active ?? true}
                />{" "}
                {t("active")}
              </label>
            </fieldset>
            {id ? (
              commentsField
            ) : (
              <label className={label}>
                {t("associatedLicenses")}
                <select className={control} name="license_id" defaultValue="">
                  <option value="">{t("select")}</option>
                  {licenses.data?.map((license) => (
                    <option key={license.id} value={license.id}>
                      {license.shortname}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="grid content-start gap-3">
            <label className={label}>
              <span>
                {t("fullText")}
                {required}
              </span>
              <textarea
                className={`${control} min-h-72 resize-y py-2 md:min-h-96`}
                name="text"
                required
                placeholder={t("textPlaceholder")}
                readOnly={Boolean(id && !obligation?.text_updatable)}
                value={text ?? obligation?.text ?? ""}
                onChange={(event) => setText(event.target.value)}
              />
              {id && !obligation?.text_updatable && (
                <span className="text-sm text-dashboard-muted">
                  {t("textReadOnly")}
                </span>
              )}
            </label>
            <ObligationSimilarity
              text={text ?? obligation?.text ?? ""}
              excludeId={id}
            />
          </div>
        </fieldset>
        {mutation.isError && (
          <p role="alert" className="px-8 text-destructive">
            {t("saveError")}
          </p>
        )}
        <div className="flex shrink-0 justify-end gap-3 border-t border-dashboard-divider px-8 py-4">
          <ActionButton
            type="button"
            variant="outline"
            className="min-w-36"
            disabled={mutation.isPending}
            onClick={() =>
              router.push(
                id ? `/obligations/${encodeURIComponent(id)}` : "/obligations",
              )
            }
          >
            {t("cancel")}
          </ActionButton>
          <ActionButton
            type="submit"
            disabled={mutation.isPending}
            className="min-w-36"
          >
            {id ? t("update") : t("save")}
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
