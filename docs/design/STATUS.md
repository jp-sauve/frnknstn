# STATUS

Live progress tracker for [mvp-implementation-plan.md](mvp-implementation-plan.md).
Every step starts unchecked. When you complete a step: verify its Acceptance
Criteria, check its box below, and commit both the code and this file together.

**How to resume work**: find the first unchecked box below. Read that step's
full entry in [mvp-implementation-plan.md](mvp-implementation-plan.md). Do not
skip ahead — later steps assume earlier ones are done exactly as specified.

_Last updated: 2026-08-04 — initial plan created, no implementation started._

## Phase 0 — Tooling & Scaffolding

- [x] 0.1 — Initialize monorepo root
- [ ] 0.2 — Shared TypeScript config package
- [x] 0.2 — Shared TypeScript config package
- [x] 0.3 — Shared ESLint + Prettier config
- [x] 0.4 — Vitest workspace base config
- [x] 0.5 — Scaffold `@frnknstn/core` package skeleton

## Phase 1 — Runtime Core Foundations

- [ ] 1.1 — Core primitives: errors, ServiceToken
- [ ] 1.2 — ServiceRegistry implementation
- [ ] 1.3 — Module Registry + ModuleInstance state
- [ ] 1.4 — Dependency resolution algorithm
- [ ] 1.5 — RuntimeContext + createRuntime skeleton (manual modules)

## Phase 2 — Manifest & Configuration

- [ ] 2.1 — Manifest Zod schema + validateManifest
- [ ] 2.2 — Environment override resolution
- [ ] 2.3 — Per-module config validation
- [ ] 2.4 — Wire manifest + config into Runtime
- [ ] 2.5 — Module loaders (Static + DynamicImport)

## Phase 3 — Module System Completion

- [ ] 3.1 — Confirm setup/dispose lifecycle wiring (hardening + edge cases)
- [ ] 3.2 — Module-provided services end-to-end with dependency ordering
- [ ] 3.3 — ModuleExports storage & retrieval hardening
- [ ] 3.4 — `@frnknstn/core` public API surface freeze + package README

## Phase 4 — Experiment Engine

- [ ] 4.1 — Scaffold `@frnknstn/experiments` + types
- [ ] 4.2 — Deterministic hashing + weighted selection
- [ ] 4.3 — `createExperimentResolver`
- [ ] 4.4 — Wire experiments into `@frnknstn/core`'s Runtime

## Phase 5 — React Integration

- [ ] 5.1 — Scaffold `@frnknstn/react` + `RuntimeProvider`
- [ ] 5.2 — `useService`, `useModule`, `useModuleConfig`
- [ ] 5.3 — `useExperiment`, `useExperimentVariant`
- [ ] 5.4 — `RuntimeErrorBoundary`
- [ ] 5.5 — `createLazyModuleComponent` + `ModuleComponent`

## Phase 6 — Next.js Integration

- [ ] 6.1 — Scaffold `@frnknstn/nextjs` + `loadManifest`
- [ ] 6.2 — `createServerRuntime` (+ `getRuntime`)
- [ ] 6.3 — Snapshot serialization & client reconstruction
- [ ] 6.4 — `RuntimeProviderServer`

## Phase 7 — Demo Application

- [ ] 7.1 — Scaffold `apps/demo-nextjs` (no modules yet)
- [ ] 7.2 — `@frnknstn/demo-module-notifications`
- [ ] 7.3 — `@frnknstn/demo-module-search`
- [ ] 7.4 — `@frnknstn/demo-module-dashboard`
- [ ] 7.5 — Author the final canonical demo manifest
- [ ] 7.6 — Wire demo pages to real modules
- [ ] 7.7 — End-to-end verification & README walkthrough

---

**Total**: 0 / 39 steps complete.

Once all 39 steps are checked, the MVP defined in
[mvp-implementation-plan.md](mvp-implementation-plan.md) is complete. Next
work should be selected from [roadmap.md](roadmap.md) and would need its own
new implementation-plan document(s) — this plan and STATUS file cover the MVP
only.
