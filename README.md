<!--
SPDX-FileCopyrightText: © 2026 Siemens AG
SPDX-FileContributor: Dearsh Oberoi <dearsh.oberoi@siemens.com>
SPDX-License-Identifier: GPL-2.0-only
-->

# LicenseDB Frontend

Next.js App Router with pinned stable releases of `next-intl`, NextAuth.js v4,
and TanStack Query. No prerelease integration libraries are used.

## Getting Started

Install dependencies with `npm ci`. Create `.env.local` from `.env.example` and
configure the values below, then run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

The root URL redirects to `/en` or `/de` based on the locale cookie and browser
language. Pages and their root layout live in `app/[locale]`.

## License management

License lists use backend pagination and search, with a default backend name
sort. Separate sorting and filtering controls are not currently shown. Deleting
a license marks it inactive; its data is retained.
CSV exports prefix spreadsheet-active values and include a version marker
column so LicenseDB can restore the original values on re-import. JSON exports
retain the original values without spreadsheet-oriented changes.
License requests use the authenticated browser session to call `LICENSEDB_API_URL`
directly. The backend URL must be reachable by the browser and allow the
frontend origin, `Authorization`, and the required request methods through CORS.
The backend remains responsible for authorization.
License extension fields are read from `public/externalRef.yaml`. Deployments
must configure its license fields to match the backend's generated external
reference schema. Supported field types are `string`, `int`, and `boolean`,
with `input`, `textarea`, or `checkbox` component types. Legacy
`formComponentPath` values select the corresponding input, textarea, or
checkbox, matching the old UI. An acknowledgement field appears only when it is
configured and supported by the backend schema. Changes to the file require
redeploying the frontend. If it cannot be loaded or is invalid, license saving
is disabled so configured data is not silently discarded.

## Internationalisation

- Supported locales and the default locale are defined in `i18n/routing.ts`.
- Translations live in `messages/en.json` and `messages/de.json`.
- Use `getTranslations` from `next-intl/server` in Server Components and
  `useTranslations` from `next-intl` in Client Components.
- Import locale-aware `Link`, `useRouter`, and `redirect` from `i18n/navigation.ts`.
- `proxy.ts` handles locale detection and optimistic route-permission checks; API routes and static assets are excluded.
- `i18n/request.ts` uses the stable `next/root-params` API. Locales are prerendered
  with `generateStaticParams`, preserving the existing Cache Components setup.
  The provider tree streams inside Suspense and checks OAuth availability at
  request time, so secrets can be supplied at deployment runtime.
- Translation keys and locales are typed through `i18n/types.d.ts`. When adding a
  locale, update routing, the message loader, the selector, and the message catalog.

## Authentication

Set `AUTH_MODE=credentials` or `AUTH_MODE=oauth`. Only the selected provider is
registered. Missing/invalid configuration disables login and returns `503` from
auth endpoints. All configuration is server-only; never use `NEXT_PUBLIC_` for
secrets. Restart the server after changing auth mode or provider settings.

| Variable            | Value                                                            |
| ------------------- | ---------------------------------------------------------------- |
| `NEXTAUTH_URL`      | Canonical application origin, HTTPS in production                |
| `NEXTAUTH_SECRET`   | A strong random secret, generated with `openssl rand -base64 32` |
| `AUTH_MODE`         | `credentials` or `oauth`                                         |
| `LICENSEDB_API_URL` | API base including `/api/v1`, required for both modes            |

Production requires HTTPS URLs. HTTP is permitted only for loopback development
URLs. Use a deployment secret manager and never commit `.env.local`.

### Credentials Mode

The supplied backend contract uses **username/password**, not email/password.
The form submits `POST /api/v1/login` with `{username, password}`. An email can
only be used as the username if the backend supports it; this spec does not promise
email login. No browser-side password storage or local password verification is used.

Login returns `{data: {access_token, refresh_token, expires_at}}`. The server
uses that token to fetch `GET /api/v1/users/profile`, expecting `data` to contain
one user, and uses `id`, `display_name`, `user_email`, and `user_level`.
The backend role is stored in the encrypted session token for route checks.
The encrypted HTTP-only NextAuth JWT stores backend tokens. The browser session
also exposes the backend access token for direct API calls; the refresh token and
passwords are not included in the browser session.

Before expiry, the JWT callback calls `POST /api/v1/refresh-token` with
`{refresh_token}`. Invalid or failed refresh invalidates the app identity. Backend
requests have a ten-second timeout, reject redirects, and do not use public caches.
The backend must enforce password hashing, rate limiting, lockout, and user access
policies. Configure gateway rate limits for frontend auth endpoints as well.
Concurrent requests near expiry can cause concurrent refreshes; configure a safe
refresh-token rotation policy or shared server-side session storage if required.

### OAuth Mode

Configure `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, and optionally `OAUTH_NAME`.
`OAUTH_WELL_KNOWN_URL` is the only endpoint setting and is required. It must point
to a standards-compliant OIDC discovery document; authorization, token, and userinfo
endpoints are discovered automatically. Explicit endpoint settings are not supported.
`OAUTH_SCOPE` defaults to `openid profile email`; any override must include `openid`.
OAuth mode uses ID-token validation and requires PKCE, state, and nonce. Providers
must support these protocol checks. Nonstandard provider protocols require a
dedicated adapter.

Register the callback URL `http://localhost:3000/api/auth/callback/oauth` locally,
or `https://YOUR_ORIGIN/api/auth/callback/oauth` in production. ID-token claims must supply
a stable `sub` or `id`; `OAUTH_PROFILE_ID_CLAIM` can select another top-level claim.
Optional `name`, `email`, and `picture` are mapped into the session.

OAuth mode authenticates the frontend through the identity provider. For the
dashboard, it forwards the provider ID token, matching the legacy LicenseDB UI;
credentials mode forwards the backend access token. After OAuth authentication,
the server sends the ID token to `POST /api/v1/users/oidc` before accepting sign-in;
the backend must guarantee that a 409 means the authenticated user already exists.
After provisioning, the server retrieves the backend profile for its role.
Other provisioning or profile failures deny sign-in. Role checks remain the backend's
responsibility. The backend must validate the token
issuer, signature, expiry, and intended audience before protected access; ID
tokens are intended for the client, not as general-purpose API access tokens.

`lib/auth.ts` owns the provider configuration. NextAuth's handlers are exposed at
`/api/auth/[...nextauth]`. The header supports sign-in/sign-out and preserves the
current locale on return. Configuration is read at request time. Switching auth mode
or provider rejects old session identities. User IDs are namespaced by provider.

Sessions use encrypted JWT cookies with an eight-hour lifetime. The backend
access token (the ID token in OAuth mode) is exposed to browser JavaScript for
direct API calls, so an XSS vulnerability can disclose it. The session includes a stable user ID for
scoping personal-data query keys. This supplies authentication, not a complete
authorization policy: enforce application permissions on the server at every
protected operation. JWT sessions do not provide immediate server-side revocation;
use a database session adapter if that is required.

`/api/me` is a protected example: it validates the session on the server, returns
`401` for an unauthenticated caller, and never publicly caches personal data. When
using `getServerSession(getAuthOptions())` in Server Components with Cache Components,
keep the session read inside a Suspense boundary, not at the top of a layout.

## Data Fetching

`DiffViewer` in `components/diff-viewer.tsx` accepts a `changes` array with
`fieldName`, `fieldValueOld`, and `fieldValueNew` for each field. It displays
strings as text and formats other values as JSON. It is a reusable component and
does not fetch audit changes itself.

The app shell is shared, but dashboard data is loaded only by the dashboard
page, after authentication. Its runtime work waits until navigation rather than
running during prefetch. It requests the dashboard summary and the latest eight
audits from the backend with `no-store`; future pages should load their own data
and authenticate their own protected operations. The shared layout is not an
authorization boundary. Audit timestamps are shown in UTC. Missing dashboard
counts are shown as unavailable rather than as zero.
Additional audit pages load directly from the browser using the current session.
Selecting an audit loads its changelog from the backend and displays its field
changes in the diff viewer.
The configured backend URL must be reachable from the browser and allow the
frontend origin and Authorization header via CORS.

The dashboard sends the sign-in token to both endpoints, without requesting
`/apiCollection`. If the token is missing, it does not call the backend. OAuth
ID-token refresh is not implemented; sign in again when the token expires.
Endpoints configured as public remain accessible directly without frontend login.

The users page loads active users on the server using the sign-in token.
Pagination is reflected in the URL. Users are displayed in backend order; the
frontend does not sort individual pages.
Creating a user uses a shared authenticated client helper to obtain the current
session and send a POST directly from the browser, following the SW360 frontend
approach. The configured backend URL must be reachable
from the browser and allow the frontend origin and Authorization header via CORS.
The backend must enforce user-management permissions.
`SUPER_ADMIN` is an existing backend role, but the backend creation API accepts
only `USER` and `ADMIN` as new user roles.
The total and pagination controls use `paginationmeta.resource_count` from the
users response, without another request. The current backend counts users before
applying the active filter, so inactive users can make this total inaccurate.
The proxy maps the users route to the `ADMIN` and `SUPER_ADMIN` roles stored at
sign-in and returns HTTP 403 for other signed-in users without an API request.
Existing sessions without a role must sign in again. Role changes also require a
new sign-in for the proxy check; backend authorization remains authoritative and
continues to enforce current permissions on every API request.
The users endpoint remains protected even when dashboard reads are public.
A `401` means the backend did not accept the sign-in token; a `403` means the
backend denied the account's permissions. Configure and provision backend OIDC
authentication separately, including issuer, signing keys, token audience and
user-role mapping; a successful frontend login alone does not grant API access.

The obligation pages use the current browser session and call the backend
directly. The backend URL must be browser-reachable, and CORS must permit the
frontend origin, Authorization and Content-Type headers, and the methods used by
the application. The backend enforces authorization. List search and pagination
run on the backend; the frontend does not filter a single page.
The backend's license-preview endpoint supplies the association selector.
Export uses the all-status obligation export endpoint. CSV exports escape
spreadsheet formulas and include a marker for safe round-trip import. Imports
containing IDs require confirmation because they may update existing records.
For obligation import and export, choose JSON or CSV first. Selecting the
chosen format again clears it. An empty JSON array contains no records to
import; use a populated file such as the demo fixture below.
When the backend does not permit editing an obligation's topic or text, the
form displays those fields as read-only. Existing license associations are
displayed and preserved during edits. The detail and edit views check for
similar obligations using the backend and exclude the current record. The
current backend response does not provide an SCP ID.

For local UI testing only, create an obligation type, category and
classification named `DEMO` in Obligation Settings, then import
`examples/demo-obligations.json` through Export / Import Obligations. Importing
creates records in the configured backend; use a disposable test backend and do
not import the sample repeatedly. The sample is never loaded automatically.

`app/providers.tsx` creates one TanStack `QueryClient` per mounted app instance,
with a 60-second default stale time and one retry. Use `useQuery` and `useMutation`
in Client Components; Server Components can continue using Next.js `fetch`.

`lib/api.ts` provides `fetchJson<T>` with HTTP error handling and AbortSignal
support. `hooks/use-current-user.ts` is an authenticated query example for
`/api/me`, with a user-specific key, no retained inactive cache, and no retries
for client errors. Handle its loading, error, and success states in consuming UI.
The generic return type is a compile-time contract, not runtime JSON validation.
The users list relies on this contract for the backend response shape.

The header clears the query cache before sign-in/sign-out. Scope any additional
personal-data query keys by user identity and never publicly cache protected data.

## Validation

```bash
npm run lint
npm test
npx next typegen
npx tsc --noEmit
npm run build
npm audit --omit=dev
```

Full verification requires a running LicenseDB backend for credentials mode, or
real provider credentials and a registered callback URL for OAuth mode. Check
sign-in, session retrieval, refresh, the protected API, sign-out, and rejection of
unauthenticated requests before deployment.

The unit tests use Node.js native TypeScript stripping; run them with Node.js 22.18+
or Node.js 24+.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
