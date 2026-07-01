# Project: new-iris-frontend

Next.js app for the IRIS marketing platform: managing marketing efforts,
creatives, items, journeys, domains, sources, approvals, copywriters, tags and
related entities. Lives at `apps/new-iris-frontend` inside the
`@agora-frontends` Nx monorepo (pnpm workspace).

> Source code is the source of truth. The two in-repo docs
> (`apps/new-iris-frontend/docs/`) predate the current stack: they mention
> `next-safe-action` and a `customFetch` helper that the codebase **no longer
> uses**. Follow the patterns described here, which match the live code.

## Tech stack (from root `package.json`)

- **Next.js 16.2.9**, App Router, React Server Components. (README/AGENTS.md say
  14/15 — outdated; package.json is authoritative.)
- **React 19.2.7** + `react-dom` 19.2.7. React Compiler is enabled
  (`babel-plugin-react-compiler`).
- **TypeScript 5.9.3**, `strict: true`.
- **KendoUI React** (`@progress/kendo-react-*`, v14.4.1) — primary UI library.
- **Tailwind CSS 4** (`@tailwindcss/postcss`) for layout/utility styling.
- **CKEditor 5** (47.6.0, incl. premium features) for rich text.
- **Monaco Editor** (`@monaco-editor/react`) for code editing.
- **TanStack Query v5** (`@tanstack/react-query`) — client-side fetching/caching.
- **Zod v3** (`zod` ^3.25) — all schema/validation.
- **Conform** (`@conform-to/react`, `@conform-to/zod`) — form handling. This is
  the real forms stack (NOT next-safe-action).
- **Zustand v5** + custom signals (`src/global-signals`, shared-ui `signals`)
  for state.
- **NextAuth 5 (beta)** + `jose` + Keycloak for auth.
- **date-fns v4** + `@date-fns/tz` for dates/timezones.
- **dnd-kit** for drag-and-drop. **exceljs** / **pdfkit** for exports.
- **New Relic** browser agent for telemetry.
- Tooling: **pnpm 10.33**, **Nx 22.7.5**, **ESLint 9 (flat config)**,
  **Prettier**, **Vitest 4** + Testing Library + jsdom.

## Build note (important)

Production build runs **`next build --webpack`** (see `project.json`). Next 16
defaults to Turbopack but the app has pre-existing circular dependencies that
break the Turbopack production bundler. Dev/serve still use Turbopack. Don't
"fix" this by switching the build to Turbopack.

## Path aliases (`tsconfig.json`)

- `@/*` → `apps/new-iris-frontend/src/*`
- `@agora-frontends/shared-ui` → `libs/shared/ui/src/index.ts`
- `@env.global` → root `env.global.ts`

Always import via these aliases, not long relative paths.

## Directory layout (`src/`)

```
actions/      Server Actions (mutations). Files: <domain>.action.ts
app/
  [organization]/   Org-scoped pages: efforts, creatives, items, journeys,
                    domains, source, approvals, copywriters, marketing-campaign,
                    offers, placements, tag-management, reports, ...
  api/              Route handlers
auth/         Session, token, org context, permission guards/providers
components/   Shared React components (ckeditor/, monaco-editor/, dialogs/,
              form/, filters/, ...)
constants/    Constant values (default sorts, grid consts, ...)
enums/        TS enums (incl. RevalidateTag)
hooks/        Custom hooks
schemas/      Zod schemas. Files: <entity>.schema.ts
services/
  api/        Read operations. Files: get-<thing>.ts
  helpers/    logging, correlation id, error handling
  hooks/      service-bound hooks
  index.ts    Barrel re-exporting services
types/        Shared types (ApiResponse, ...)
utils/        Helpers incl. fetch.ts (the `get` helper) and revalidateCaches
proxy.ts      Middleware: auth redirect + org resolution + correlation id
```

Page-specific components/schemas/hooks live next to their route under
`app/[organization]/<domain>/` (e.g. `tag-management/utils/category-form.schema.ts`).

## Core patterns (mirror these exactly)

### Server Actions — `src/actions/<domain>.action.ts`

Start with both directives, validate with Conform, call the API with the bearer
token + `organizationId` header, handle errors via the shared helper, then
revalidate caches with `RevalidateTag` enum values.

```ts
"use server";
import "server-only";

import { parseWithZod } from "@conform-to/zod";
import { getAuthToken, getOrganizationData } from "@/auth/session";
import { RevalidateTag } from "@/enums";
import {
  getMarketingManagementUrl,
  handleActionErrorResponse,
} from "@/services";
import { revalidateCaches } from "@/utils";

export async function createThing(_prev, formData: FormData) {
  const { token: authToken } = await getAuthToken();
  if (!authToken) throw new Error("Failed to get OAuth token");

  const { organizationId } = await getOrganizationData();
  const submission = parseWithZod(formData, { schema: ThingFormSchema });
  if (submission.status === "error") return submission.reply();

  const response = await fetch(`${getMarketingManagementUrl()}/thing`, {
    method: "POST",
    body: JSON.stringify(buildPayload(submission.payload)),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
      organizationId,
    },
  });
  const json = await response.json();
  if (!response.ok) {
    return handleActionErrorResponse(
      response,
      "create thing action",
      /* correlationId */ undefined,
      json,
      submission,
    );
  }
  revalidateCaches([RevalidateTag.Things]);
  return submission.reply();
}
```

### Read services — `src/services/api/get-<thing>.ts`

`'use server'`, use the `get` helper from `@/utils/fetch` (it injects auth, org,
correlation id, and cache tags), throw on non-OK, log via `handleErrorLogging`.
Re-export new public functions from `src/services/index.ts`.

```ts
"use server";
import { getAuthToken } from "@/auth/session";
import { RevalidateTag } from "@/enums";
import { get } from "@/utils/fetch";
import { getMarketingManagementUrl } from "./get-base-url";

export async function getThings(): Promise<ThingType[]> {
  const { token: authToken } = await getAuthToken();
  if (!authToken) throw new Error("Failed to get OAuth token");

  const url = new URL(`${getMarketingManagementUrl()}/things`);
  const response = await get(url, { authToken, tags: [RevalidateTag.Things] });
  if (!response.ok) throw new Error(response.statusText);
  return response.json();
}
```

Listing endpoints take `{ sort, kendoFilter, page, pageSize, filters }` and set
`Page`/`PageSize`/`Sorts`/`Filters`/`KendoFilters` search params; counts hit the
`/count` sibling endpoint.

### Schemas — `src/schemas/<entity>.schema.ts`

One Zod object per entity, export an inferred type. Files named `*.schema.ts`
are exempt from `no-unused-vars`.

```ts
import { z } from "zod";

export const ThingSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
});
export type ThingType = z.infer<typeof ThingSchema>;
```

### Forms — Conform + config-driven

Pattern: server **page** fetches data and builds a config (`FormSchemaType`,
array of `{ sections: [{ sectionTitle, fields: [{ inputProperties }] }] }`) →
wraps children in a **context provider** → a `'use client'` **controller**
renders the shared `Form` component with `serverAction`, `formZodSchema`, and
submit text. The `Form` component uses `useActionState` + Conform's `useForm`
with `parseWithZod`; you rarely modify it. See
`apps/new-iris-frontend/docs/form-creation.md` for the field config shape (but
ignore its next-safe-action references).

Form rules: simple forms only via the generic config; complex forms get a
route-specific form. Each custom input's `id` = field name. Non-submit buttons
need `type="button"`. Don't pass functions (e.g. `visible: () => ...`) from
server to client components — they aren't serializable.

### Data fetching split

- **Server-side first.** Fetch in server components / actions so tokens and
  sensitive data never reach the client. Pass data down via a provider.
- **Client fetching only when necessary** (conditional forms, modals,
  grid pagination) using TanStack Query. To call a server action from a query,
  wrap it in a `queryFn` — calling the action directly as `queryFn` doesn't work.

### Auth & requests

- `getAuthToken()` and `getOrganizationData()` from `@/auth/session` are
  server-only. Every API call needs `Authorization: Bearer <token>` and an
  `organizationId` header.
- `proxy.ts` (middleware) resolves the org from the first path segment, enforces
  sign-in/refresh redirects, and sets `x-correlation-id`.
- Routes are org-scoped: `app/[organization]/<domain>/...`. Visiting `/<org>`
  redirects to `/<org>/efforts`.
- Server env vars are declared/validated in `apps/new-iris-frontend/env.ts` via
  `@t3-oss/env-nextjs`. Client vars must be `NEXT_PUBLIC_`-prefixed.

## UI rules (KendoUI-first)

1. If KendoUI has a component, **use it**.
2. Achieve the layout via **props** before reaching for CSS.
3. If only the styling is missing, use the Kendo component and add **minimal,
   colocated CSS overrides** — never broad overrides (they break on Kendo
   upgrades).
4. Only build a **custom component** when KendoUI genuinely can't do it; note
   why. Tailwind is fine for page layout/spacing around Kendo components.

Reusable building blocks live in `@agora-frontends/shared-ui` (data grid, forms,
advanced search, ckeditor, monaco, signals, etc.) — check there before writing
new shared UI.

## Code quality (enforced by ESLint flat config)

- **`no-console: error`** — use the shared `logger` (from `@/services`) instead.
- **`@nx/enforce-module-boundaries`** — respect project boundaries.
- Unused vars are a warning; prefix intentionally-unused args with `_`.
- React Compiler / react-hooks rules are present (some downgraded to `warn`);
  honor `rules-of-hooks` and `exhaustive-deps`.
- `react-you-might-not-need-an-effect` is on — avoid unnecessary `useEffect`.
- Prettier formats `*.{json,md,css,scss}`; ESLint runs with `--max-warnings=0`
  on staged JS/TS via lint-staged + Husky. Don't add comments that just narrate
  the code.

## Things to avoid

- **Don't reach for `useEffect` unless it's truly necessary.** The
  `react-you-might-not-need-an-effect` ESLint rule is on for a reason. Most uses
  are avoidable — prefer these instead:
  - Derive values during render instead of computing them into state in an
    effect (no "state mirrors props/other state" effects).
  - Handle user-driven logic in event handlers, not in an effect that watches
    state.
  - Fetch on the **server** (server components / actions) or with TanStack Query
    — not via `useEffect` + `fetch`/`setState`.
  - Transform/derive lists with `useMemo`, not an effect that writes to state.
  - Legitimate uses are real external synchronization: subscriptions, DOM/3rd
    party (CKEditor/Monaco/Kendo) wiring, timers, logging. Even then, prefer the
    shared signals/hooks if one already exists.
- **Don't `console.*`** — `no-console` is an error. Use `logger` from
  `@/services`.
- **Don't introduce a non-KendoUI UI library or hand-roll a component** that
  KendoUI (or `@agora-frontends/shared-ui`) already provides. No broad CSS
  overrides of Kendo internals.
- **Don't use `next-safe-action` or a `customFetch` helper** — they're gone.
  Forms use Conform (`parseWithZod`); reads use the `get` helper in
  `@/utils/fetch`. (The in-repo `docs/` still reference the old approach.)
- **Don't fetch on the client by default** or expose tokens/secrets to the
  client. Keep `getAuthToken`/`getOrganizationData` and env secrets server-side.
- **Don't pass functions** (or other non-serializable values) from server to
  client components.
- **Don't switch the production build to Turbopack** — it breaks on the app's
  circular dependencies (see `project.json`); keep `next build --webpack`.
- **Don't use deep relative imports** (`../../../...`) — use the aliases `@/*`,
  `@agora-frontends/shared-ui`, `@env.global`.
- **Don't use `any`** or silence the type checker; model data with Zod schemas
  and inferred types. Don't suppress lint rules to make warnings disappear.
- **Don't add narrating comments** that just restate what the code does.
- **Don't bypass the established pattern** (Server Action for mutations, `get-*`
  service for reads, `*.schema.ts` for validation) — match the sibling files.

## Testing

- **Vitest** + Testing Library + jsdom. Test files `*.spec.ts(x)`.
- Focus unit tests on shared components in `libs/shared/ui`. **No e2e tests.**

## Commands (run via Nx, prefixed with pnpm)

```bash
pnpm nx dev new-iris-frontend            # dev server (Turbopack) → localhost:3000
pnpm nx build new-iris-frontend          # prod build (webpack, see note above)
pnpm nx test new-iris-frontend           # vitest
pnpm nx test new-iris-frontend --coverage.enabled=true
pnpm nx lint new-iris-frontend           # eslint
```

Local dev with self-signed certs: set `NODE_TLS_REJECT_UNAUTHORIZED=0`.
