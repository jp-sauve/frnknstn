# frnknstn — Design Documentation Index

**frnknstn** is a framework-agnostic runtime application composition engine,
with first-class React and Next.js support. This index links every design
document in `docs/design/`, in the intended reading order.

If you are an implementing session picking up work: you do **not** need to
read all of these. Go straight to [STATUS.md](STATUS.md) to find the next
unchecked step, then read only that step's entry in
[mvp-implementation-plan.md](mvp-implementation-plan.md) plus whichever
specific document(s) it names.

## Reading order

1. [glossary.md](glossary.md) — Authoritative terminology. Every other
   document uses these terms exactly as defined here.
2. [vision.md](vision.md) — Problem statement, the final project name
   (`frnknstn`) and its rationale, prior-art comparison, design principles.
3. [architecture-overview.md](architecture-overview.md) — High-level
   package boundaries, Mermaid system diagrams, layered view.
4. [runtime-design.md](runtime-design.md) — Runtime core internals:
   lifecycle, dependency resolution algorithm, Service Registry, Module
   Registry, RuntimeContext construction.
5. [manifest-spec.md](manifest-spec.md) — Manifest Zod schema, validation
   rules, versioning, environment overrides, and the canonical demo
   manifest reused throughout the rest of the documentation.
6. [module-spec.md](module-spec.md) — `ModuleDefinition` interface,
   lifecycle hooks, and full walkthroughs of the three demo Modules
   (search, dashboard, notifications).
7. [configuration-system.md](configuration-system.md) — Config typing,
   validation, defaults, environment overrides, per-module scoping.
8. [experiment-engine.md](experiment-engine.md) — Deterministic hashing
   algorithm, weighted variant assignment, overrides, fallback behavior.
9. [react-integration.md](react-integration.md) — `RuntimeProvider`, hooks,
   error boundaries, Suspense/lazy loading.
10. [nextjs-integration.md](nextjs-integration.md) — App Router
    integration, server/client component boundary, snapshot hydration.
11. [runtime-lifecycle.md](runtime-lifecycle.md) — End-to-end lifecycle
    sequence diagrams (boot → resolve → init → ready → teardown) and error
    paths.
12. [public-api.md](public-api.md) — **Single source of truth** for every
    public export across every package. All code examples elsewhere must
    match this exactly.
13. [folder-structure.md](folder-structure.md) — Full monorepo layout,
    workspace/build tooling configuration.
14. [mvp-implementation-plan.md](mvp-implementation-plan.md) — The 39
    atomic, ordered implementation steps across 8 phases. **The primary
    document for downstream implementation work.**
15. [STATUS.md](STATUS.md) — Live, checkable progress tracker mirroring
    the plan above. Start here when resuming work.
16. [roadmap.md](roadmap.md) — Future architecture: remote configuration,
    visual console, remote module registry, marketplace, advanced
    dependency resolution, hot updates, advanced experimentation,
    observability, developer experience/CLI.
17. [open-questions.md](open-questions.md) — Genuinely unresolved
    questions, each with options considered and why it's deferred.
18. [risks.md](risks.md) — Technical and adoption risks with mitigations.
19. [tradeoffs.md](tradeoffs.md) — Key design trade-offs and the reasoning
    behind each choice.
20. [nongoals.md](nongoals.md) — What the MVP explicitly does not include,
    and why each cut is safe.

## Final decisions at a glance

| Decision | Value |
|---|---|
| Project name | `frnknstn` |
| npm scope | `@frnknstn` |
| Public packages | `@frnknstn/core`, `@frnknstn/experiments`, `@frnknstn/react`, `@frnknstn/nextjs` |
| Package manager | pnpm `>=9.12.0` |
| Monorepo tooling | pnpm workspaces + Turborepo |
| Build tool | tsup |
| Test framework | Vitest |
| Lint/format | ESLint 9 (flat config) + Prettier 3 |
| Schema/validation | Zod `^3.23` |
| Language | TypeScript `>=5.5`, strict mode, ESM only |
| Node | `>=20.11.0` |
| React / Next.js | React 19, Next.js `>=15` (App Router only) |
| License | MIT |

See [tradeoffs.md](tradeoffs.md) for the reasoning behind each of these.
