// SPDX-FileCopyrightText: 2026 Siemens AG
// SPDX-License-Identifier: GPL-2.0-only

export function SimilarityScore({
  score,
  strong,
}: {
  score: number;
  strong: boolean;
}) {
  return (
    <span className="relative flex size-14 shrink-0 items-center justify-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="16"
          className="stroke-dashboard-border"
        />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="16"
          pathLength="100"
          strokeDasharray={`${score} ${100 - score}`}
          className={strong ? "stroke-license-risk-green" : "stroke-license-risk-orange"}
        />
      </svg>
      <span className="relative text-xs font-medium text-dashboard-ink">
        {score}%
      </span>
    </span>
  );
}
