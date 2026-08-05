# Model Selection Per Implementation Step

Model/context/effort recommendation per step of
[mvp-implementation-plan.md](docs/design/mvp-implementation-plan.md), scoped to
models available on a **Copilot Pro** subscription. Pick the model in VS
Code's model picker before starting each step's session.

## Legend

| Tier | Model | When to use |
|---|---|---|
| Low | **GPT-5 mini** | Fully-specified, mechanical, no algorithmic content (config files, boilerplate, trivial wiring) |
| Standard | **GPT-5.3-Codex** | Typical multi-file implementation work with clear specs to follow |
| High | **Claude Sonnet 5** | Algorithmic correctness, cross-file/cross-package consistency, subtle ordering or concurrency behavior |

**Context size**: leave on **Standard** for every step unless noted
**Extended (1M)** — extended context only helps on steps that require the
model to hold many existing files in view at once to check consistency; it
costs more, so only use it where flagged.

**Effort/reasoning level**: matches the tier above (Low → standard reasoning,
Standard → standard reasoning, High → higher reasoning level if your picker
exposes that control for the model).

## Phase 0 — Tooling & Scaffolding

| Step | Model | Context | Effort |
|---|---|---|---|
| 0.1 — Initialize monorepo root | GPT-5 mini | Standard | Low |
| 0.2 — Shared TypeScript config package | GPT-5 mini | Standard | Low |
| 0.3 — Shared ESLint + Prettier config | GPT-5 mini | Standard | Low |
| 0.4 — Vitest workspace base config | GPT-5 mini | Standard | Low |
| 0.5 — Scaffold `@frnknstn/core` package skeleton | GPT-5 mini | Standard | Low |

## Phase 1 — Runtime Core Foundations

| Step | Model | Context | Effort |
|---|---|---|---|
| 1.1 — Core primitives: errors, ServiceToken | GPT-5.3-Codex | Standard | Standard |
| 1.2 — ServiceRegistry implementation | GPT-5.3-Codex | Standard | Standard |
| 1.3 — Module Registry + ModuleInstance state | GPT-5.3-Codex | Standard | Standard |
| 1.4 — Dependency resolution algorithm | Claude Sonnet 5 | Standard | High |
| 1.5 — RuntimeContext + createRuntime skeleton (manual modules) | Claude Sonnet 5 | Standard | High |

## Phase 2 — Manifest & Configuration

| Step | Model | Context | Effort |
|---|---|---|---|
| 2.1 — Manifest Zod schema + validateManifest | GPT-5.3-Codex | Standard | Standard |
| 2.2 — Environment override resolution | GPT-5 mini | Standard | Low |
| 2.3 — Per-module config validation | GPT-5 mini | Standard | Low |
| 2.4 — Wire manifest + config into Runtime | Claude Sonnet 5 | Standard | High |
| 2.5 — Module loaders (Static + DynamicImport) | GPT-5.3-Codex | Standard | Standard |

## Phase 3 — Module System Completion

| Step | Model | Context | Effort |
|---|---|---|---|
| 3.1 — Confirm setup/dispose lifecycle wiring (hardening + edge cases) | GPT-5.3-Codex | Standard | Standard |
| 3.2 — Module-provided services end-to-end with dependency ordering | GPT-5.3-Codex | Standard | Standard |
| 3.3 — ModuleExports storage & retrieval hardening | GPT-5 mini | Standard | Low |
| 3.4 — `@frnknstn/core` public API surface freeze + package README | Claude Sonnet 5 | **Extended** | High |

## Phase 4 — Experiment Engine

| Step | Model | Context | Effort |
|---|---|---|---|
| 4.1 — Scaffold `@frnknstn/experiments` + types | GPT-5 mini | Standard | Low |
| 4.2 — Deterministic hashing + weighted selection | Claude Sonnet 5 | Standard | High |
| 4.3 — `createExperimentResolver` | GPT-5.3-Codex | Standard | Standard |
| 4.4 — Wire experiments into `@frnknstn/core`'s Runtime | Claude Sonnet 5 | Standard | High |

## Phase 5 — React Integration

| Step | Model | Context | Effort |
|---|---|---|---|
| 5.1 — Scaffold `@frnknstn/react` + `RuntimeProvider` | Claude Sonnet 5 | Standard | Standard |
| 5.2 — `useService`, `useModule`, `useModuleConfig` | GPT-5.3-Codex | Standard | Standard |
| 5.3 — `useExperiment`, `useExperimentVariant` | GPT-5.3-Codex | Standard | Standard |
| 5.4 — `RuntimeErrorBoundary` | GPT-5 mini | Standard | Low |
| 5.5 — `createLazyModuleComponent` + `ModuleComponent` | GPT-5.3-Codex | Standard | Standard |

## Phase 6 — Next.js Integration

| Step | Model | Context | Effort |
|---|---|---|---|
| 6.1 — Scaffold `@frnknstn/nextjs` + `loadManifest` | GPT-5 mini | Standard | Low |
| 6.2 — `createServerRuntime` (+ `getRuntime`) | Claude Sonnet 5 | Standard | High |
| 6.3 — Snapshot serialization & client reconstruction | Claude Sonnet 5 | **Extended** | High |
| 6.4 — `RuntimeProviderServer` | Claude Sonnet 5 | Standard | High |

## Phase 7 — Demo Application

| Step | Model | Context | Effort |
|---|---|---|---|
| 7.1 — Scaffold `apps/demo-nextjs` (no modules yet) | GPT-5 mini | Standard | Low |
| 7.2 — `@frnknstn/demo-module-notifications` | GPT-5.3-Codex | Standard | Standard |
| 7.3 — `@frnknstn/demo-module-search` | GPT-5.3-Codex | Standard | Standard |
| 7.4 — `@frnknstn/demo-module-dashboard` | GPT-5.3-Codex | Standard | Standard |
| 7.5 — Author the final canonical demo manifest | Claude Sonnet 5 | **Extended** | High |
| 7.6 — Wire demo pages to real modules | GPT-5 mini | Standard | Low |
| 7.7 — End-to-end verification & README walkthrough | Claude Sonnet 5 | **Extended** | High |