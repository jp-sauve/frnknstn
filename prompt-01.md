# Project Planning Prompt

I want to design and implement a new open-source TypeScript library focused on **runtime application composition**, **configuration-driven applications**, and **runtime experimentation** for React and Next.js.

This is **NOT** a feature flag library.

Instead, it is an application runtime that composes an application from modules using manifests, configuration, dependency resolution, and experiment assignments.

The architecture should support React, but should be designed so that the core runtime is framework-agnostic and could later support Node.js services or other UI frameworks.

The working project name is **`frnknstn`** (rename it if you propose a better one, but state the final name explicitly in the Vision document and use it consistently everywhere — package names, folder names, examples).

---

# Role & Process

You are acting as a **principal engineer producing a design package for an open-source project**, not as the implementer. A **separate, later LLM session** (with no memory of this conversation) will pick up your output and implement it incrementally, one step at a time, over many future sessions.

This means:

* Your output must be **self-contained**. A future session must be able to open one plan document (or one step of it) and have everything needed to act, without re-deriving decisions you already made.
* Do not leave open technical decisions that block implementation (package manager, build tool, test framework, etc.) — make a decision, document it, and justify it briefly. Open questions that are genuinely deferrable go in `open-questions.md` instead.
* Every document must be internally consistent with every other document. If an API signature, type name, or file path appears in more than one place, it must match exactly. Re-read your own output for contradictions before finishing.
* Do not produce placeholder sections ("TBD", "to be filled in later", "etc."). If something is genuinely out of scope, say so explicitly and explain why, in [nongoals.md](docs/design/nongoals.md) or [roadmap.md](docs/design/roadmap.md).

---

# Goal

Generate a comprehensive engineering design and implementation plan split across multiple Markdown files, written directly into this workspace.

The output should resemble the documentation that would exist before beginning implementation on a real open-source project.

Include architecture diagrams (Mermaid where appropriate), API proposals, implementation phases, examples, trade-offs, and rationale.

Avoid placeholder documentation.

Design this as if it were intended to become a mature open-source library.

---

# Output Location & Structure

Write all design documentation under `docs/design/` in this workspace, one file per topic (see **Documentation Requested** below for the required filenames). Do not put design docs anywhere else.

Additionally produce:

* `docs/design/00-index.md` — a table of contents linking every design document, in the intended reading order, with a one-sentence summary of each.
* `docs/design/glossary.md` — a single authoritative glossary (module, manifest, runtime, service, capability, experiment, variant, module registry, etc.). Every other document must use these terms exactly as defined here — do not introduce synonyms.
* `docs/design/mvp-implementation-plan.md` — see **Task Decomposition Requirements** below; this is the most important document for downstream execution.
* `docs/design/STATUS.md` — a lightweight, machine-readable-ish progress tracker (a checklist of every step from the implementation plan, initially all unchecked) that future sessions update as they complete steps. This is how a future LLM with no conversation history figures out what has already been done and what to do next.

---

# Project Goals

The runtime should:

* Load applications from configuration.
* Dynamically compose applications from modules.
* Support runtime configuration.
* Support dependency injection.
* Support runtime module loading.
* Support runtime experiments (A/B and multivariate).
* Validate manifests before application startup.
* Be strongly typed with TypeScript.
* Be framework-agnostic at its core.
* Have first-class support for React and Next.js.

The runtime should feel similar to how operating systems compose applications from shared libraries and services rather than how React applications are traditionally built.

---

# MVP Scope

Design an MVP that demonstrates the architecture without excessive complexity.

The MVP should include:

## Runtime Core

A runtime responsible for:

* loading a manifest
* resolving module dependencies
* validating manifests
* initializing modules
* exposing a runtime context
* lifecycle management
* registering services
* configuration injection

---

## Manifest System

Design a manifest capable of defining:

* enabled modules
* module implementation
* configuration
* environment overrides
* experiments
* version information

Example concepts:

* modules
* config
* experiments
* services
* capabilities

---

## Module System

Design a module interface.

Modules should be able to expose things like:

* id
* version
* dependencies
* services
* routes
* React components
* providers
* initialization
* cleanup
* configuration schema

The runtime should discover or load these modules and compose the application.

---

## Experiment Engine

Include a lightweight experimentation engine.

The MVP should support:

* variant assignment
* weighted variants
* deterministic assignment by user ID
* manual override
* experiment context
* runtime component selection

Do NOT build analytics.

Assume Adobe Analytics (or another analytics provider) records experiment results.

The runtime is only responsible for assigning and resolving variants.

---

## Configuration

Support runtime configuration.

Configuration should:

* be validated
* be typed
* allow defaults
* support environment overrides
* support per-module configuration

---

## React Integration

Create a React package that provides:

* RuntimeProvider
* hooks
* module loading
* experiment hooks
* configuration hooks
* service resolution
* error boundaries

---

## Next.js Integration

Create a Next.js example application using the App Router.

The runtime should initialize from the server.

Support:

* Server Components
* Client Components
* Middleware integration (future)
* Dynamic imports
* Lazy loading

---

# Demo Application

Create a small demonstration application that exercises the runtime.

Use three independent modules.

Suggested modules:

## Search Module

Contains:

* Search page
* Search component
* Configurable placeholder
* Configurable debounce
* Two interchangeable search implementations for experimentation

---

## Dashboard Module

Contains:

* Dashboard page
* Configurable widgets
* Demonstrates runtime composition
* Demonstrates dependency on shared services

---

## Notifications Module

Contains:

* Notification provider
* Toast component
* Configurable position
* Runtime registration of notifications

---

Demonstrate:

* runtime composition
* dependency resolution
* configuration injection
* module initialization
* experiment assignment
* swapping implementations without rebuilding
* enabling/disabling modules through configuration only

---

# Non-Goals

The MVP should NOT include:

* authentication
* databases
* persistence
* remote configuration server
* analytics implementation
* user interface for editing manifests
* distributed module registry
* plugin marketplace

Those belong in future planning.

---

# Future Features

Document future architecture for:

## Remote Configuration

Loading manifests from APIs.

Versioned manifests.

Rollback.

Caching.

Offline support.

---

## Visual Configuration Console

Editing manifests.

Editing experiments.

Editing module configuration.

Publishing versions.

---

## Remote Module Registry

Downloading modules.

Module signing.

Version compatibility.

Semantic versioning.

---

## Marketplace

Third-party modules.

Permissions.

Sandboxing.

Trust model.

---

## Advanced Dependency Resolution

Version constraints.

Optional dependencies.

Capability matching.

Dependency graphs.

Cycle detection.

---

## Hot Runtime Updates

Applying manifest changes without restarting.

Module unloading.

Live configuration updates.

Incremental recomposition.

---

## Experimentation

Targeting rules.

Audience segmentation.

Multivariate testing.

Progressive rollout.

Kill switches.

Scheduled activation.

---

## Observability

Runtime diagnostics.

Dependency visualization.

Performance metrics.

Module lifecycle tracing.

Manifest validation reports.

---

## Developer Experience

CLI.

Scaffolding.

Manifest generation.

Schema generation.

Documentation generation.

Type generation.

Runtime inspector.

Developer tools.

---

# Documentation Requested

Produce the following Markdown files under `docs/design/`, using these exact filenames so future sessions can find them predictably:

* `00-index.md` — Index / table of contents / reading order
* `glossary.md` — Authoritative terminology
* `vision.md` — Vision, problem statement, prior art comparison (feature flag SDKs, micro-frontend frameworks, module federation, OS service composition analogy)
* `architecture-overview.md` — High-level architecture, package boundaries, Mermaid system diagram
* `runtime-design.md` — Runtime core internals: lifecycle, dependency resolution algorithm, service registry, context
* `manifest-spec.md` — Manifest schema, versioning, validation rules, JSON Schema or Zod-style examples
* `module-spec.md` — Module interface, lifecycle hooks, capability declarations
* `configuration-system.md` — Config typing, validation, defaults, environment overrides, per-module scoping
* `experiment-engine.md` — Assignment algorithm, deterministic hashing, weighting, overrides, experiment context
* `react-integration.md` — `RuntimeProvider`, hooks, error boundaries, suspense/lazy loading
* `nextjs-integration.md` — App Router integration, server/client component boundary, server-side runtime init
* `runtime-lifecycle.md` — End-to-end lifecycle sequence (boot → resolve → init → ready → teardown), Mermaid sequence diagram
* `public-api.md` — Consolidated, authoritative public API surface for every package (this is the single source of truth; all code examples elsewhere must match it exactly)
* `folder-structure.md` — Full monorepo folder/package layout
* `mvp-implementation-plan.md` — See **Task Decomposition Requirements** below
* `roadmap.md` — Future features (remote config, visual console, module registry, marketplace, advanced dependency resolution, hot updates, advanced experimentation, observability, developer experience/CLI)
* `open-questions.md` — Genuinely unresolved questions, each with the options considered and why it's deferred
* `risks.md` — Technical and adoption risks with mitigations
* `tradeoffs.md` — Key design trade-offs and the reasoning for each choice made

Each document should contain substantial technical detail suitable for guiding implementation, including Mermaid diagrams where they clarify structure or flow, and concrete TypeScript code examples (interfaces, type signatures, usage snippets) rather than prose-only descriptions.

---

# Task Decomposition Requirements (`mvp-implementation-plan.md`)

This document drives all future implementation work, one step at a time, across many separate LLM sessions with no shared memory. Structure it accordingly:

* Break the MVP into an ordered list of **discrete, atomic steps** (e.g., "Step 1: Scaffold monorepo and tooling", "Step 2: Implement manifest schema + validation", "Step 3: Implement dependency resolution graph", ...). Prefer more, smaller steps over fewer, large ones — a step should be completable and independently verifiable in a single focused session.
* For **every step**, include, in a consistent format:
  * **Goal** — one sentence.
  * **Preconditions** — which prior steps must be complete (by number).
  * **Files to create/modify** — explicit paths.
  * **Details** — enough specification to implement without consulting other design docs (but may reference `public-api.md`/`manifest-spec.md`/etc. by name for the authoritative signatures).
  * **Acceptance criteria** — concrete, checkable (e.g., "`pnpm test` passes for `packages/core/src/resolver.test.ts`"; "manifest with a missing dependency throws `MissingDependencyError`").
  * **Out of scope** — explicitly what NOT to do in this step, to prevent scope creep across sessions.
* Order steps so each has a working, testable state at the end (no "big bang" integration step at the very end).
* Group steps into phases (e.g., Phase 0: tooling/scaffolding, Phase 1: runtime core, Phase 2: manifest + config, Phase 3: modules, Phase 4: experiments, Phase 5: React integration, Phase 6: Next.js integration, Phase 7: demo app) and mirror this grouping in `docs/design/STATUS.md`.
* Assume the implementing session will read only: `STATUS.md`, the current step's entry in `mvp-implementation-plan.md`, and whichever specific reference doc(s) that step points to — not the entire design corpus. Write accordingly.

---

# Technical Decisions (make these explicit and final; do not leave open)

* Language: TypeScript, strict mode, ESM only.
* React 19, Next.js (App Router only, latest stable).
* Package manager: choose one (e.g., pnpm) and state it — used consistently in every command example.
* Monorepo tooling: choose a workspace/build orchestration tool (e.g., pnpm workspaces + Turborepo, or Nx) and state why.
* Build tool per package (e.g., tsup, vite library mode) — state which and why.
* Test framework (e.g., Vitest) and how it's wired per package.
* Lint/format tooling (ESLint + Prettier, or Biome) and shared config location.
* Schema/validation library for manifests and config (e.g., Zod) — state which and why, since this affects `manifest-spec.md`, `configuration-system.md`, and `public-api.md` consistently.
* Package naming convention for the monorepo (e.g., `@monster/core`, `@monster/react`, `@monster/nextjs`, `@monster/experiments`) — use this exact convention everywhere.
* Minimum supported Node.js and TypeScript versions.
* License (e.g., MIT) for the open-source repo.
* Dependency Injection where appropriate; minimal runtime dependencies; tree-shakable packages; monorepo-friendly architecture; excellent developer experience; open-source quality code organization.

---

# Definition of Done for This Planning Task

* All files listed in **Documentation Requested** exist under `docs/design/`, plus `STATUS.md`.
* `00-index.md` links every document and matches the actual files written.
* No contradictions in terminology, API signatures, file paths, or package names across documents (cross-check against `glossary.md` and `public-api.md`).
* `mvp-implementation-plan.md` is broken into atomic, independently executable steps per the **Task Decomposition Requirements**, and `STATUS.md` contains a matching, initially-unchecked checklist.
* No placeholder or "TBD" content anywhere; anything unresolved is captured in `open-questions.md` with rationale for deferring it.

---

The resulting design should prioritize extensibility, composability, and long-term maintainability over short-term simplicity. Assume this project may eventually support applications with hundreds of independently developed modules and become a foundational runtime for large-scale React and Next.js applications.
