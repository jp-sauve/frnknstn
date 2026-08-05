# Folder Structure

Full monorepo layout for `frnknstn`. This exact structure is authoritative — the
implementation plan ([mvp-implementation-plan.md](mvp-implementation-plan.md))
references these paths directly.

```
frnknstn/
├── apps/
│   └── demo-nextjs/                    # @frnknstn/demo-nextjs (private)
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── search/
│       │   │   └── page.tsx
│       │   └── dashboard/
│       │       └── page.tsx
│       ├── manifest.json               # canonical demo manifest, see manifest-spec.md
│       ├── next.config.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── vitest.config.ts
│
├── packages/
│   ├── core/                           # @frnknstn/core
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── runtime.ts
│   │   │   ├── context.ts
│   │   │   ├── lifecycle.ts
│   │   │   ├── services/
│   │   │   │   ├── token.ts
│   │   │   │   └── registry.ts
│   │   │   ├── modules/
│   │   │   │   ├── definition.ts
│   │   │   │   ├── registry.ts
│   │   │   │   └── loader.ts
│   │   │   ├── manifest/
│   │   │   │   ├── schema.ts
│   │   │   │   ├── validate.ts
│   │   │   │   └── environment.ts
│   │   │   ├── config/
│   │   │   │   └── validate.ts
│   │   │   ├── resolver/
│   │   │   │   └── dependency-order.ts
│   │   │   ├── logger.ts
│   │   │   └── errors.ts
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsup.config.ts
│   │   └── vitest.config.ts
│   │
│   ├── experiments/                    # @frnknstn/experiments
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── schema.ts
│   │   │   ├── hash.ts
│   │   │   └── resolver.ts
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsup.config.ts
│   │   └── vitest.config.ts
│   │
│   ├── react/                          # @frnknstn/react
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── runtime-provider.tsx
│   │   │   ├── hooks.ts
│   │   │   ├── error-boundary.tsx
│   │   │   └── lazy-module-component.tsx
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsup.config.ts
│   │   └── vitest.config.ts
│   │
│   ├── nextjs/                         # @frnknstn/nextjs
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── load-manifest.ts
│   │   │   ├── server-runtime.ts
│   │   │   ├── snapshot.ts
│   │   │   └── runtime-provider-server.tsx
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsup.config.ts
│   │   └── vitest.config.ts
│   │
│   └── modules/
│       ├── search/                     # @frnknstn/demo-module-search (private)
│       │   ├── src/
│       │   │   ├── index.ts
│       │   │   ├── module.ts
│       │   │   ├── config.ts
│       │   │   ├── SearchPage.tsx
│       │   │   ├── ClassicSearch.tsx
│       │   │   └── InstantSearch.tsx
│       │   ├── package.json
│       │   ├── tsconfig.json
│       │   └── vitest.config.ts
│       │
│       ├── dashboard/                  # @frnknstn/demo-module-dashboard (private)
│       │   ├── src/
│       │   │   ├── index.ts
│       │   │   ├── module.ts
│       │   │   ├── config.ts
│       │   │   ├── DashboardPage.tsx
│       │   │   └── widgets/
│       │   │       ├── RecentSearchesWidget.tsx
│       │   │       └── NotificationsSummaryWidget.tsx
│       │   ├── package.json
│       │   ├── tsconfig.json
│       │   └── vitest.config.ts
│       │
│       └── notifications/              # @frnknstn/demo-module-notifications (private)
│           ├── src/
│           │   ├── index.ts
│           │   ├── module.ts
│           │   ├── config.ts
│           │   ├── NotificationProvider.tsx
│           │   ├── Toast.tsx
│           │   └── service.ts
│           ├── package.json
│           ├── tsconfig.json
│           └── vitest.config.ts
│
├── tooling/
│   ├── tsconfig/                       # @frnknstn/tsconfig (private)
│   │   ├── base.json
│   │   ├── react-library.json
│   │   └── package.json
│   └── eslint-config/                  # @frnknstn/eslint-config (private)
│       ├── index.js
│       └── package.json
│
├── docs/
│   └── design/                         # this design package
│       ├── 00-index.md
│       ├── glossary.md
│       ├── vision.md
│       ├── architecture-overview.md
│       ├── runtime-design.md
│       ├── manifest-spec.md
│       ├── module-spec.md
│       ├── configuration-system.md
│       ├── experiment-engine.md
│       ├── react-integration.md
│       ├── nextjs-integration.md
│       ├── runtime-lifecycle.md
│       ├── public-api.md
│       ├── folder-structure.md
│       ├── mvp-implementation-plan.md
│       ├── STATUS.md
│       ├── roadmap.md
│       ├── open-questions.md
│       ├── risks.md
│       ├── tradeoffs.md
│       └── nongoals.md
│
├── .github/
│   └── workflows/
│       └── ci.yml                      # pnpm install → turbo lint test build
├── pnpm-workspace.yaml
├── turbo.json
├── package.json                        # root scripts: build/test/lint via turbo
├── vitest.workspace.ts
├── eslint.config.js                    # re-exports @frnknstn/eslint-config
├── .prettierrc.json
├── .gitignore
├── .npmrc
├── LICENSE                             # MIT
└── README.md
```

## `pnpm-workspace.yaml`

```yaml
packages:
  - "apps/*"
  - "packages/*"
  - "packages/modules/*"
  - "tooling/*"
```

## Root `package.json` (scripts excerpt)

```jsonc
{
  "name": "frnknstn-monorepo",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@9.12.0",
  "engines": { "node": ">=20.11.0" },
  "scripts": {
    "build": "turbo run build",
    "test": "turbo run test",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "format": "prettier --write ."
  }
}
```

## `turbo.json` (task graph excerpt)

```jsonc
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "test": { "dependsOn": ["build"] },
    "lint": {},
    "typecheck": { "dependsOn": ["^build"] }
  }
}
```

Each package's own `package.json` declares `"name": "@frnknstn/<name>"` (or
`@frnknstn/demo-module-<name>` / `@frnknstn/demo-nextjs` for demo code),
`"private": true` for everything except `core`, `experiments`, `react`, and
`nextjs`, `"type": "module"`, and a `build`/`test`/`lint`/`typecheck` script
matching the Turborepo task names above (`tsup` for build, `vitest run` for
test, `eslint .` for lint, `tsc --noEmit` for typecheck).
