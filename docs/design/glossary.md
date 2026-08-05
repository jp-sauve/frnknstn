# Glossary
##

This is the single authoritative source of terminology for the **frnknstn** project.
Every other document in `docs/design/` must use these terms exactly as defined here.
Do not introduce synonyms (e.g. do not say "plugin" for "module", or "flag" for
"experiment") anywhere else in the documentation or in code comments/APIs.

---

### Application (Host Application)

The end-user-facing program (a React app, a Next.js app, or in the future a Node.js
service) that embeds a **Runtime** instance and renders/executes the **Modules**
the Runtime composes. The Host Application owns the process/request lifecycle; the
Runtime owns composition of behavior within it.

### Runtime

The framework-agnostic engine, implemented in `@frnknstn/core`, responsible for:
loading and validating a **Manifest**, resolving **Module** dependency order,
initializing Modules, exposing a **RuntimeContext**, and managing the overall
**Lifecycle** (`created → resolving → initializing → ready`, and `disposing →
disposed`, or `error`). Created via `createRuntime()`. See
[public-api.md](public-api.md) for the exact `Runtime` interface.

### RuntimeContext

The object passed into every Module's `setup()`/`dispose()` hooks and exposed to
the Host Application (directly, or via `@frnknstn/react`'s `RuntimeProvider`). It
provides access to: the resolved **Configuration** for a module, the
**ServiceRegistry**, the current **Module** instances, the **Experiment Resolver**,
and a **Logger**. It does not expose mutation methods for manifest or module state —
it is a read/query façade over the Runtime.

### Manifest

A declarative, versioned JSON/TypeScript document that describes a specific
deployment of an Application: which **Modules** are enabled, how each Module is
loaded, each Module's **Configuration**, **Environment Override**s, registered
**Service**s, and **Experiment** definitions. Manifests are validated with
`validateManifest()` before the Runtime uses them. See
[manifest-spec.md](manifest-spec.md).

### Module

A self-contained, independently developable unit of functionality — the "part"
that the Runtime stitches into the running Application. A Module declares an `id`,
`version`, optional `dependencies` (other Module ids), an optional `configSchema`,
optional `services` it registers, and optional `setup()`/`dispose()` lifecycle
hooks. A Module may export UI (React components, routes) via `ModuleExports`. See
[module-spec.md](module-spec.md).

### ModuleDefinition

The static TypeScript object/export that describes a Module's shape (id, version,
dependencies, schema, hooks). This is what a **Module Loader** resolves to before
the Runtime instantiates it.

### ModuleInstance

The live, runtime-tracked representation of a Module after loading: its `id`,
`version`, current `state` (`ModuleLifecycleState`), and its `exports` (the value
returned from `setup()`). Retrieved via `Runtime.getModule(id)`.

### ModuleExports

The value a Module's `setup()` hook may return: a bag of `routes`, `components`,
and/or arbitrary named values that other Modules or the Host Application can read
via `ModuleInstance.exports`.

### Module Loader

A pluggable strategy (`ModuleLoader` interface) the Runtime uses to turn a
`ModuleLoaderRef` (declared in the Manifest) into a concrete `ModuleDefinition`.
MVP ships two implementations: `StaticModuleLoader` (module object already in
memory) and `DynamicImportModuleLoader` (resolves via `import()` of an ES module
specifier, enabling **Runtime Module Loading**).

### Module Registry

The Runtime subsystem that tracks known Modules, their `ModuleDefinition`s, and
their `ModuleInstance` state across the Lifecycle. Internal to `@frnknstn/core`;
not directly exposed as public API (accessed through `Runtime.getModule()`).

### Service

A shared, reusable capability (an API client, a cache, a logger, a notification
dispatcher, etc.) registered into the **ServiceRegistry** — either by the Host
Application before `Runtime.start()`, or by a Module during its `setup()` hook.
Services are the unit of **Dependency Injection** in frnknstn: consumers resolve
them by `ServiceToken`, not by concrete class or import path.

### ServiceToken\<T\>

A typed, unique-by-`id` handle created with `createServiceToken<T>(id)`, used both
to register a Service implementation and to resolve it later with
`getService(token)` / `useService(token)`. The generic parameter `T` gives
compile-time type safety without runtime reflection.

### ServiceRegistry

The Runtime subsystem that stores `ServiceRegistration`s keyed by `ServiceToken`
and resolves them (instantiating singletons lazily on first resolution, by
default). Internal to `@frnknstn/core`; exposed through `Runtime.getService()` /
`Runtime.tryGetService()` and `RuntimeContext.getService()`.

### Dependency Resolution

The process, performed once during the Runtime's `resolving` Lifecycle phase, of
computing a valid initialization order for enabled Modules based on their declared
`dependencies: string[]` (other Module ids). Implemented as a topological sort
(Kahn's algorithm) over the Module dependency graph. Throws
`MissingDependencyError` if a declared dependency is not present/enabled in the
Manifest, or `CyclicDependencyError` if the graph contains a cycle. See
[runtime-design.md](runtime-design.md).

> **Capability** and **capability-based dependency resolution** (matching Modules
> by an abstract contract rather than by concrete `id`) are **not** part of the
> MVP. They are documented as future work in [roadmap.md](roadmap.md). Do not use
> the term "Capability" to describe MVP-era `ServiceToken`-based DI — Services and
> Capabilities are deliberately distinct concepts in this project.

### Configuration

Typed, validated settings supplied to a Module via the Manifest's per-module
`config` object (optionally overridden per **Environment**), validated against the
Module's `configSchema` (a Zod schema) before `setup()` is called. See
[configuration-system.md](configuration-system.md).

### Environment

A named deployment context (e.g. `"development"`, `"staging"`, `"production"`)
supplied to `createRuntime({ environment })`. Used to select **Environment
Override**s in the Manifest.

### Environment Override

A Manifest-level, per-module, per-environment partial override of `enabled` and/or
`config`, applied on top of the module's base entry when
`resolveManifestForEnvironment()` runs.

### Experiment

A named runtime decision point, declared in the Manifest's `experiments` array,
with two or more **Variant**s. The **Experiment Resolver** deterministically
assigns a subject (user or session) to one Variant. frnknstn only performs
assignment/resolution — it assumes an external analytics provider (e.g. Adobe
Analytics) records exposure and outcome data. See
[experiment-engine.md](experiment-engine.md).

### Variant

One named option of an Experiment, with a relative `weight` (used for weighted
random-but-deterministic assignment) and an optional `payload` (arbitrary JSON,
commonly used to select a component or a config override).

### Experiment Assignment

The result of resolving a subject against an Experiment: `{ experimentId,
variantId, payload, reason }`, where `reason` is `"hash"` (deterministic
assignment), `"override"` (manual override), or `"fallback"` (no subject id
available; first variant returned deterministically).

### Override (Experiment Override)

An explicit, manually specified `experimentId → variantId` mapping that bypasses
hashing, used for QA, demos, and local development.

### Experiment Resolver

The `@frnknstn/experiments` runtime object (`createExperimentResolver()`) that
holds Experiment definitions, subject id resolution, and Overrides, and exposes
`assign()` / `getAssignments()` / `override()` / `clearOverride()`.

### Lifecycle

The ordered set of states a **Runtime** passes through:
`created → resolving → initializing → ready`, or `error` on failure, and
`disposing → disposed` on teardown. Each **Module** has its own, narrower
`ModuleLifecycleState`: `pending → initializing → ready`, or `error`, and
`disposed`. See [runtime-lifecycle.md](runtime-lifecycle.md).

### Logger

The minimal structured logging interface (`debug`/`info`/`warn`/`error`) the
Runtime and Modules use; a default console-based implementation
(`createConsoleLogger()`) is provided, and Host Applications may supply their own
via `RuntimeOptions.logger`.

### Runtime Options (`RuntimeOptions`)

The configuration object passed to `createRuntime()`: the Manifest, the
Environment, pre-registered host Services, an optional custom Module Loader, an
optional Logger, and an optional lifecycle-change callback.

### Package (monorepo package)

One publishable (or private, for internal tooling/demo code) unit in the
`pnpm`/Turborepo monorepo, living under `packages/*` or `apps/*`, each with its
own `package.json` named `@frnknstn/<name>`. See
[folder-structure.md](folder-structure.md).
