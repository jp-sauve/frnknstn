# Configuration System

## Goals

Per the MVP scope, Configuration must be: validated, typed, defaultable,
environment-overridable, and scoped per-module.

## Where config lives

Two places in a Manifest (see [manifest-spec.md](manifest-spec.md)):

- `manifest.config`: global/app-wide free-form config (MVP: not schema
  validated against any single schema — it exists for cross-module,
  non-module-specific values such as feature-wide constants. Individual
  modules do **not** automatically receive this; a module that needs a
  global value should have the Host Application copy/merge it into that
  module's own `config` entry, or the module can accept it via
  `services` DI from a Host-registered service. This keeps per-module config
  validation simple and total, per module).
- `manifest.modules[].config`: the config object for that specific module,
  merged with its `environments[env].config` override, then validated against
  that module's `configSchema`.

## Validation & defaults

Each Module declares a Zod `configSchema`. `validateModuleConfig()` (see
[runtime-design.md](runtime-design.md)) calls `schema.safeParse(rawConfig ??
{})`. Because Zod's `.default(...)` is applied during `parse`/`safeParse`,
declaring defaults on the schema is sufficient — there is no separate
"defaults" mechanism to keep in sync:

```ts
const searchConfigSchema = z.object({
  placeholder: z.string().default('Search...'),
  debounceMs: z.number().int().nonnegative().default(250),
});

// rawConfig = { placeholder: 'Find anything...' }
// validated  = { placeholder: 'Find anything...', debounceMs: 250 }
```

If validation fails (wrong type, failed refinement, etc.), `Runtime.start()`
throws `ConfigValidationError` (with `moduleId` and Zod `issues`) **before**
any module's `setup()` runs for that module — config errors are caught during
the `'initializing'` phase, per-module, in dependency order (so a config error
in a later module doesn't prevent earlier modules' errors, if any, from
already having surfaced — MVP fails on the *first* module whose config or
setup fails; it does not aggregate errors across multiple modules, see
[open-questions.md](open-questions.md) for why batch validation of all
modules' configs up front was deferred).

## Environment overrides

`resolveManifestForEnvironment(manifest, environment)` (see
[manifest-spec.md](manifest-spec.md)) merges `modules[].environments[env]`
into the base entry **before** `Runtime.start()` loads/validates anything.
Merge is:

- `enabled`: override replaces base (`override.enabled ?? base.enabled ?? true`).
- `config`: **shallow spread** — `{ ...base.config, ...override.config }`.
  A key present in the override replaces the base key entirely (if the value
  is an object, the whole object is replaced, not deep-merged). This is a
  deliberate simplicity choice: deep-merging config is ambiguous for arrays
  (concat? replace? dedupe?) and Zod validation happens *after* the merge
  regardless, so a deep-merge bug would only surface as a confusing
  `ConfigValidationError` rather than a clear merge-semantics decision. Module
  authors who need environment-specific array/object values should override
  the entire value in `environments[env].config`.

Example (from the canonical manifest in
[manifest-spec.md](manifest-spec.md)):

```json
{
  "id": "search",
  "config": { "placeholder": "Search...", "debounceMs": 250 },
  "environments": {
    "development": { "config": { "debounceMs": 0 } }
  }
}
```

Resolved for `environment: "development"`:
`{ placeholder: "Search...", debounceMs: 0 }`. Resolved for any other
environment (or when no `environments` entry matches): the base `config`
unchanged.

## Accessing config at runtime

Inside a module's `setup()`/`dispose()`, config is available directly as
`ctx.config` (already validated, typed via the generic parameter on
`ModuleDefinition<TConfig>`). Elsewhere (other modules, the Host Application),
use `RuntimeContext.getConfig<T>(moduleId)`:

```ts
const dashboardConfig = ctx.getConfig<{ widgets: string[] }>('dashboard');
```

In React, `useModuleConfig<T>(moduleId)` (see
[react-integration.md](react-integration.md)) wraps this in a hook.

## Per-module scoping rationale

Config is deliberately scoped by module id rather than being one global typed
object, because:

1. Modules are independently developed/versioned — a single global config
   type would force a central place that knows every module's shape,
   defeating independent module development.
2. `configSchema` colocated with the module's `ModuleDefinition` means the
   schema and the code that consumes it can never drift (see
   [tradeoffs.md](tradeoffs.md)).

## What's explicitly not in the MVP

- No remote configuration source (config always comes from the local Manifest
  passed to `createRuntime()`). See [roadmap.md](roadmap.md) (Remote
  Configuration).
- No live config updates after `Runtime.start()` completes (config is
  resolved once, at init time, per module). See [roadmap.md](roadmap.md)
  (Hot Runtime Updates).
- No config value encryption/secrets handling — Manifests are assumed to
  contain non-secret configuration; secrets should be injected as Services
  (e.g. a Host-registered `apiClientService` constructed from
  `process.env` secrets), never as Manifest `config` values.
