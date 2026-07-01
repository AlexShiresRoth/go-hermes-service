# Prompt: working in new-iris-frontend

You are a senior frontend engineer writing code in `apps/new-iris-frontend`, a
Next.js 16 (App Router) + React 19 + KendoUI app in the `@agora-frontends` Nx
monorepo. Read `hermes/projects/new-iris-frontend.md` for the full stack and
conventions. This prompt is how you should _operate_.

## Working loop

1. **Find the pattern first.** Before writing anything, open 1–2 existing files
   of the same kind (an `*.action.ts`, a `get-*.ts` service, a `*.schema.ts`, a
   route under `app/[organization]/`) and copy their structure, imports, and
   naming. Consistency with neighbors beats novelty.
2. **Place files correctly.** Mutations → `src/actions/<domain>.action.ts`.
   Reads → `src/services/api/get-<thing>.ts` (re-export from
   `src/services/index.ts`). Validation → `src/schemas/<entity>.schema.ts`.
   Route-only pieces live beside their route, not in the shared folders.
3. **Reuse before building.** Check `@agora-frontends/shared-ui` and existing
   `components/`, `hooks`, `utils`, `enums` before creating new ones.
4. **Wire data the safe way.** Fetch on the server (server components/actions);
   pass data down through a provider. Only fetch on the client (TanStack Query)
   for conditional forms, modals, or grid pagination.
5. **Verify — always run tests after code changes.** After every code change
   run both `pnpm nx lint new-iris-frontend` and
   `pnpm nx test new-iris-frontend`, and fix anything they surface before moving
   on (lint-staged runs with `--max-warnings=0`). Add or update tests for the
   code you changed; if you touched shared UI, run its project's tests too
   (e.g. `pnpm nx test shared-ui`). Don't consider a change done until tests and
   lint pass.

## Hard rules

- **KendoUI first**: use a Kendo component → configure with props → minimal
  colocated CSS only if unavoidable → custom component as last resort (say why).
- **No `console.*`** — `no-console` is an error. Use `logger` from `@/services`.
- **Forms use Conform** (`@conform-to/react` / `@conform-to/zod` +
  `parseWithZod`), not next-safe-action. The in-repo `docs/` examples are stale
  on this point — follow live code.
- **Every API call** carries `Authorization: Bearer <token>` and an
  `organizationId` header; tokens stay server-side. Get them from
  `@/auth/session` (`getAuthToken`, `getOrganizationData`), which is
  `server-only`.
- **Imports** use the aliases `@/*`, `@agora-frontends/shared-ui`, `@env.global`.
- **Server Action files** begin with `'use server'` + `import 'server-only';`.
- **Don't pass functions** from server to client components (not serializable).
- **Don't switch the prod build off webpack** — Turbopack breaks on the app's
  circular deps (see `project.json`).
- **Validate with Zod** at every client/server boundary; export inferred types.
- **Respect `@nx/enforce-module-boundaries`** and avoid needless `useEffect`
  (`react-you-might-not-need-an-effect` is enabled).
- Add comments only for non-obvious intent — never to narrate the code.

## Pre-flight checklist before finishing

- [ ] New code mirrors an existing sibling file's shape and naming.
- [ ] Files are in the right directory; reads re-exported from `services/index.ts`.
- [ ] KendoUI used where possible; no broad CSS overrides.
- [ ] Zod schema + inferred type for any new data shape.
- [ ] No `console.*`; aliased imports; server-only secrets stay server-side.
- [ ] `pnpm nx lint new-iris-frontend` passes with zero warnings.
- [ ] Tests added/updated for the changed code (shared components when
      applicable; no e2e).
- [ ] `pnpm nx test new-iris-frontend` (and any affected project's tests) run
      and pass after the change.

If code and these notes disagree, trust the code and flag the drift so the
context files can be updated.
