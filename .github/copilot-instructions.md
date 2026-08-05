# frnknstn — Repo Custom Instructions

This is the **frnknstn** monorepo: a framework-agnostic runtime application
composition engine with first-class React/Next.js support. Full design docs
live under `docs/design/` — see [docs/design/00-index.md](../docs/design/00-index.md).

## Before doing anything

1. Read [docs/design/STATUS.md](../docs/design/STATUS.md) to find the first
   unchecked implementation step.
2. Read only that step's entry in
   [docs/design/mvp-implementation-plan.md](../docs/design/mvp-implementation-plan.md),
   plus whichever specific doc(s) it names. Do not read the entire
   `docs/design/` corpus unless a step explicitly asks you to.
3. Implement exactly what that step describes — no more, no less. Do not
   implement later steps early, and do not add features/refactors beyond
   what the step's "Details" section specifies.
4. Verify the step's Acceptance Criteria by actually running the listed
   commands (e.g. `pnpm --filter @frnknstn/core test`) — don't just assume
   the code is correct.
5. Check the step off in `docs/design/STATUS.md` when done.

## Fixed project decisions (do not deviate without updating the docs)

- Package manager: **pnpm** (`>=9.12.0`). Always use `pnpm`, never `npm`/`yarn`.
- Monorepo tooling: **pnpm workspaces + Turborepo**.
- Build tool per package: **tsup**. Test framework: **Vitest**
  (`vitest run` per package). Lint: **ESLint 9** flat config. Format:
  **Prettier 3**.
- Schema/validation library: **Zod** (`^3.23`).
- Language: **TypeScript >=5.5, strict mode, ESM only** (no CommonJS output,
  no default exports).
- Runtime targets: **Node >=24.0.0**, **React 19**, **Next.js >=16**
  (App Router only).
- License: none.
- npm scope: **`@frnknstn`**. Public packages: `@frnknstn/core`,
  `@frnknstn/experiments`, `@frnknstn/react`, `@frnknstn/nextjs`. Private
  tooling packages: `@frnknstn/tsconfig`, `@frnknstn/eslint-config`. Private
  demo packages: `@frnknstn/demo-nextjs`, `@frnknstn/demo-module-search`,
  `@frnknstn/demo-module-dashboard`, `@frnknstn/demo-module-notifications`.
- Full monorepo layout is fixed — see
  [docs/design/folder-structure.md](../docs/design/folder-structure.md).
  Don't invent alternate paths.
- `docs/design/public-api.md` is the single source of truth for every public
  export/signature. If code and docs ever disagree, treat `public-api.md` as
  authoritative and flag the discrepancy rather than silently diverging
  further.

## Conventions while implementing

- Commands are always run from the repo root using
  `pnpm --filter <package-name> <script>` (e.g.
  `pnpm --filter @frnknstn/core build`) unless a step says otherwise.
- Every package's `package.json` needs `build`, `test`, `lint`, and
  `typecheck` scripts matching the Turborepo task names in
  [turbo.json](../turbo.json).
- Capability tokens / capability-based dependency resolution are explicitly
  **out of MVP scope** — module dependencies are always a plain
  `dependencies: string[]` of module ids. Don't add `requires`/`provides`
  fields.
- Don't add remote configuration, a manifest editor UI, a module registry,
  hot runtime updates, or advanced experiment targeting — these are
  documented future work in
  [docs/design/roadmap.md](../docs/design/roadmap.md), not MVP work.
