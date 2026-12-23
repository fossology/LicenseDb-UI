// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

export class ApiError extends Error {
  readonly status: number;
  readonly backendMessage: string | null;

  constructor(
    status: number,
    statusText: string,
    backendMessage: string | null = null,
  ) {
    super(`Request failed: ${status} ${statusText}`);
    this.name = "ApiError";
    this.status = status;
    this.backendMessage = backendMessage;
  }
}

export async function fetchJson<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...Object.fromEntries(new Headers(options?.headers)),
    },
  });

  if (!response.ok) {
    let message: string | null = null;
    if (response.headers.get("content-type")?.includes("application/json")) {
      try {
        const body: unknown = await response.json();
        if (body && typeof body === "object") {
          if (
            "error" in body &&
            typeof body.error === "string" &&
            body.error.trim()
          )
            message = body.error;
          else if (
            "message" in body &&
            typeof body.message === "string" &&
            body.message.trim()
          )
            message = body.message;
        }
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
    }
    throw new ApiError(response.status, response.statusText, message);
  }

  return response.json() as Promise<T>;
}
