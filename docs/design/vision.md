# Vision

## Final project name: `frnknstn`

The working name **`frnknstn`** is retained as the final name. It is a
deliberately playful contraction of *Frankenstein* — an entity assembled from
independently sourced parts and animated into a single, coherent whole. That is
exactly what this runtime does to an application: it takes independently built,
independently versioned **Modules** and stitches them together, at startup, into
one running Application, driven entirely by a **Manifest**. (It is also a fitting
match for this workspace's folder name, `monster`.)

Package scope: **`@frnknstn/*`** (see [public-api.md](public-api.md) and
[folder-structure.md](folder-structure.md)).

## Problem statement

Modern React/Next.js applications tend to accrete complexity in one of two ways:

1. **Monolithic composition.** Every page, every component, every provider is
   wired together by hand, at build time, in a single repository. Enabling or
   disabling a feature, swapping an implementation, or running an experiment
   requires a code change and a full redeploy. Teams working on independent
   features step on each other in the same files.
2. **Feature-flag bolt-ons.** Teams adopt a feature-flag SDK (LaunchDarkly,
   Optimizely, Split, homegrown) to get *some* runtime control, but flags only
   gate boolean/multivariate *values* — they do not compose modules, resolve
   dependencies between them, manage their lifecycle, or provide a shared
   service/DI layer. The application's actual structure — which features exist,
   what they depend on, how they're configured — still lives in code, not in a
   declarative, inspectable artifact.

Neither approach treats "which capabilities does this application have, and how
are they wired together" as a first-class, declarative, runtime-resolved
question. **frnknstn treats application composition itself as configuration.**

## What frnknstn is

frnknstn is a **runtime application composition engine**. Given a **Manifest** (a
versioned, validated, typed document) it:

- Determines which **Modules** are enabled (globally and per **Environment**).
- Resolves Module initialization order from declared dependencies.
- Validates and injects typed **Configuration** into each Module.
- Runs each Module's lifecycle (`setup()` / `dispose()`), giving it access to a
  **RuntimeContext** with dependency-injected **Service**s.
- Resolves **Experiment** variant assignments deterministically, so Modules (or
  the Modules a Manifest chooses to enable) can vary by user/session without a
  rebuild.
- Exposes all of the above to React (`@frnknstn/react`) and Next.js
  (`@frnknstn/nextjs`) through hooks, providers, and server/client boundary
  helpers — while remaining usable, at its core, without any UI framework at all.

## What frnknstn is not

- **Not a feature-flag SDK.** frnknstn does not focus on "is this boolean on".
  Experiments are one *use* of the runtime, not its purpose. There is no
  targeting-rule UI, no analytics pipeline, no flag dashboard in the MVP — see
  [nongoals.md](nongoals.md).
- **Not a micro-frontend framework** in the Module Federation sense — frnknstn
  does not (in the MVP) solve cross-origin/cross-build remote loading, shared
  dependency deduplication across separately deployed bundles, or iframe/shadow
  DOM isolation. Modules in the MVP are compiled into the same application build
  (or dynamically `import()`-ed from the same origin). Remote module loading is
  future work ([roadmap.md](roadmap.md)).
- **Not a state-management library.** RuntimeContext/Services are for DI and
  composition, not for arbitrary application state.

## Prior art comparison

| System | Composes app from modules? | Resolves dependencies? | Typed config injection? | Runtime experiments? | Framework-agnostic core? |
|---|---|---|---|---|---|
| LaunchDarkly / Optimizely / Split (feature-flag SDKs) | No — flags gate values, not modules | No | Partial (flag payloads only) | Yes, but rules-based, not deterministic-by-design at the SDK level | Yes (SDKs are per-language) |
| single-spa / Module Federation (micro-frontends) | Yes — composes independently built bundles | No — load order is manual/config-driven, not dependency-resolved | No | No | Partial — tied to bundler/webpack |
| Nx / Turborepo (build orchestration) | No — this is build-time composition, not runtime | Yes, but for *build graphs*, not running application modules | No | No | Yes, but irrelevant to runtime behavior |
| OS package/service managers (systemd, launchd) | Yes — analogous concept, for OS services | Yes — dependency graphs, ordering | Yes — via config files | No | N/A (not a UI concept) |
| **frnknstn** | **Yes** | **Yes** (explicit module-id dependency graph) | **Yes** (Zod-validated, typed) | **Yes** (deterministic assignment engine) | **Yes** (`@frnknstn/core` has zero UI framework dependency) |

The OS analogy is the closest conceptual match and is intentional: frnknstn's
Runtime plays the role of an init system / service manager, Modules play the role
of installed services/shared libraries, and the Manifest plays the role of a
system configuration file (think: a `systemd` unit file directory, or a package
manager's manifest) that decides what's installed/enabled on a given machine
(environment) without recompiling anything.

## Design principles

1. **Composition is declarative.** What's enabled, how it's configured, and how
   experiments are assigned should be readable from a Manifest without running
   the application.
2. **The core has no UI opinions.** `@frnknstn/core` never imports React. React
   and Next.js integrations are additive layers.
3. **Fail fast, fail typed.** Manifests, module configs, and dependency graphs
   are validated before a single Module's `setup()` runs. Errors are typed
   classes (see [public-api.md](public-api.md)), not strings.
4. **Determinism over cleverness.** Experiment assignment is a pure function of
   (subject id, salt, variant weights) — reproducible, testable, and
   explainable, never a black box.
5. **Small MVP, honest roadmap.** The MVP (see [mvp-implementation-plan.md](mvp-implementation-plan.md))
   deliberately excludes remote manifests, a visual console, module signing,
   and hot updates. These are documented, not hand-waved, in
   [roadmap.md](roadmap.md).

## Who this is for

Teams operating a large Next.js/React application with multiple independent
feature teams, who want to: enable/disable features per environment without a
redeploy, run controlled experiments on implementation choice (not just flag
values), and share cross-cutting services (auth clients, analytics dispatchers,
notification systems) through explicit, typed DI rather than ad hoc singletons
and context providers scattered through the codebase.
