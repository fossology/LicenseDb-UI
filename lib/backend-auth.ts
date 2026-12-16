// SPDX-FileCopyrightText: © 2026 Siemens AG
// SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
// SPDX-License-Identifier: GPL-2.0-only

export type BackendTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

export type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";

type TokenResponse = {
  data: {
    access_token: string;
    refresh_token?: string | null;
    expires_at: string;
  };
};

type ProfileResponse = {
  data: {
    id: string;
    display_name: string | null;
    user_email: string | null;
    user_level: string | null;
  }[];
};

function endpoint(baseUrl: string, path: string) {
  return new URL(path, `${baseUrl.replace(/\/+$/, "")}/`).toString();
}

function parseTokens(
  body: TokenResponse,
  previousRefreshToken?: string,
): BackendTokens {
  if (!body?.data) {
    throw new Error("AuthenticationUnavailable");
  }
  const { access_token: accessToken, expires_at: expiresAt } = body.data;
  const refreshToken = body.data.refresh_token ?? previousRefreshToken;
  const expiresAtMs =
    typeof expiresAt === "string" ? Date.parse(expiresAt) : NaN;
  if (
    typeof accessToken !== "string" ||
    !accessToken.trim() ||
    typeof refreshToken !== "string" ||
    !refreshToken.trim() ||
    !Number.isFinite(expiresAtMs) ||
    expiresAtMs <= Date.now()
  ) {
    throw new Error("AuthenticationUnavailable");
  }
  return { accessToken, refreshToken, expiresAt: expiresAtMs };
}

export async function getBackendProfile(token: string, baseUrl: string) {
  const response = await backendRequest(endpoint(baseUrl, "users/profile"), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) throw new Error("AuthenticationUnavailable");
  const body: ProfileResponse = await response.json();
  if (!Array.isArray(body?.data) || body.data.length !== 1) {
    throw new Error("AuthenticationUnavailable");
  }
  const user = body.data[0];
  if (!user || typeof user.id !== "string" || !user.id.trim()) {
    throw new Error("AuthenticationUnavailable");
  }
  const role: UserRole | undefined =
    user.user_level === "USER" ||
    user.user_level === "ADMIN" ||
    user.user_level === "SUPER_ADMIN"
      ? user.user_level
      : undefined;
  return {
    id: user.id,
    name: typeof user.display_name === "string" ? user.display_name : null,
    email: typeof user.user_email === "string" ? user.user_email : null,
    role,
  };
}

async function backendRequest(url: string, options: RequestInit) {
  return fetch(url, {
    ...options,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

export async function createOAuthUser(token: string, baseUrl: string) {
  if (!token.trim()) throw new Error("AuthenticationUnavailable");

  try {
    const response = await backendRequest(endpoint(baseUrl, "users/oidc"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({}),
    });
    if (!response.ok && response.status !== 409) {
      throw new Error("AuthenticationUnavailable");
    }
  } catch {
    throw new Error("AuthenticationUnavailable");
  }
}

export async function loginWithCredentials(
  credentials: { username?: string; password?: string } | undefined,
  baseUrl: string,
) {
  const username = credentials?.username?.trim() ?? "";
  const password = credentials?.password ?? "";
  if (!username || !password) return null;

  try {
    const login = await backendRequest(endpoint(baseUrl, "login"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ username, password }),
    });
    if (login.status === 401) return null;
    if (!login.ok) throw new Error("AuthenticationUnavailable");
    const tokens = parseTokens(await login.json());
    const user = await getBackendProfile(tokens.accessToken, baseUrl);

    return {
      user: {
        id: user.id,
        name: user.name ?? username,
        email: user.email,
        role: user.role,
      },
      tokens,
    };
  } catch {
    throw new Error("AuthenticationUnavailable");
  }
}

export async function refreshBackendTokens(
  tokens: BackendTokens,
  baseUrl: string,
) {
  try {
    const response = await backendRequest(endpoint(baseUrl, "refresh-token"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refresh_token: tokens.refreshToken }),
    });
    if (!response.ok) throw new Error("AuthenticationUnavailable");
    return parseTokens(await response.json(), tokens.refreshToken);
  } catch {
    throw new Error("AuthenticationUnavailable");
  }
}
