// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export type TransferFormat = "json" | "csv";

type SelectorProps = {
  name: string;
  legend: string;
} & (
  | {
      allowClear: true;
      hint: string;
      value: TransferFormat | null;
      onChange: (format: TransferFormat | null) => void;
    }
  | {
      allowClear?: false;
      value: TransferFormat;
      onChange: (format: TransferFormat) => void;
    }
);

export function TransferFormatSelector(props: SelectorProps) {
  const { name, legend, value } = props;
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="mb-1">{legend}</legend>
      {props.allowClear && (
        <span id={`${name}-hint`} className="sr-only">
          {props.hint}
        </span>
      )}
      <div className="flex gap-4">
        {(["json", "csv"] as const).map((format) => (
          <label key={format} className="flex items-center gap-1.5">
            <input
              type={props.allowClear ? "checkbox" : "radio"}
              name={name}
              checked={value === format}
              aria-describedby={props.allowClear ? `${name}-hint` : undefined}
              onChange={() => {
                if (props.allowClear)
                  props.onChange(value === format ? null : format);
                else props.onChange(format);
              }}
              className={
                props.allowClear
                  ? "size-4 appearance-none rounded-full border border-dashboard-input-text checked:border-ldb-light checked:bg-ldb-light checked:shadow-[inset_0_0_0_3px_white] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ldb-focus"
                  : "size-4 accent-ldb-light"
              }
            />
            {format.toUpperCase()}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
