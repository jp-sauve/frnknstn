# MVP Implementation Plan

This document drives all implementation work. It is written so that a future
LLM session with **no memory of prior sessions** can pick up any single step
and execute it, reading only: [STATUS.md](STATUS.md), this document's entry
for the current step, and whichever specific reference doc(s) the step names.

**Process for an implementing session:**

1. Open [STATUS.md](STATUS.md). Find the first unchecked step.
2. Read that step's full entry below.
3. Read only the reference doc(s) it names (not the whole `docs/design/`
   corpus).
4. Implement exactly what's described. Do not implement later steps early.
5. Verify the Acceptance Criteria.
6. Check the step off in [STATUS.md](STATUS.md) and commit.

Package manager: **pnpm** (`>=9.12.0`). Monorepo tool: **pnpm workspaces +
Turborepo**. Build: **tsup**. Tests: **Vitest** (`vitest run` per package).
Lint: **ESLint 9 flat config**. Format: **Prettier 3**. Schema: **Zod**. All
commands below assume the repo root
(`/home/fathead/Workspace/2026/monster`) as `cwd`, unless a path is given.

---

## Phase 0 — Tooling & Scaffolding

### Step 0.1 — Initialize monorepo root

- **Goal**: Create the root monorepo configuration (package manager, workspace
  definition, Turborepo, git, license).
- **Preconditions**: None.
- **Files to create/modify**:
  - `package.json` (root)
  - `pnpm-workspace.yaml`
  - `turbo.json`
  - `.npmrc`
  - `.gitignore`
  - `LICENSE`
  - `README.md`
- **Details**: Use the exact root `package.json`, `pnpm-workspace.yaml`, and
  `turbo.json` contents specified in
  [folder-structure.md](folder-structure.md). `.npmrc` should set
  `auto-install-peers=true` and `strict-peer-dependencies=false`. `.gitignore`
  should exclude `node_modules`, `dist`, `.turbo`, `.next`. `LICENSE` is the
  standard MIT license text with copyright holder `frnknstn contributors`.
  `README.md` should contain: project name, one-paragraph description (from
  [vision.md](vision.md) problem statement), and a "Documentation" section
  linking [docs/design/00-index.md](00-index.md).
- **Acceptance criteria**: `pnpm install` runs successfully at the repo root
  (with no packages yet, it should complete with zero packages found, no
  error). `git status` shows the new files.
- **Out of scope**: Do not create any package under `packages/`, `apps/`, or
  `tooling/` yet.

### Step 0.2 — Shared TypeScript config package

- **Goal**: Create `@frnknstn/tsconfig`, the shared base `tsconfig.json` every
  package extends.
- **Preconditions**: 0.1.
- **Files to create/modify**:
  - `tooling/tsconfig/package.json`
  - `tooling/tsconfig/base.json`
  - `tooling/tsconfig/react-library.json`
- **Details**: `package.json`: `{"name": "@frnknstn/tsconfig", "private": true,
  "version": "0.0.0", "files": ["*.json"]}`. `base.json`: `target: ES2022`,
  `module: NodeNext`, `moduleResolution: NodeNext`, `strict: true`,
  `esModuleInterop: true`, `skipLibCheck: true`, `declaration: true`,
  `isolatedModules: true`, `verbatimModuleSyntax: true`. `react-library.json`
  extends `base.json` and adds `"jsx": "react-jsx"`, `"lib": ["ES2022",
  "DOM"]`.
- **Acceptance criteria**: `pnpm install` still succeeds; `cat
  tooling/tsconfig/base.json` is valid JSON with the fields above.
- **Out of scope**: Do not wire any package to extend these configs yet
  (no packages exist).

### Step 0.3 — Shared ESLint + Prettier config

- **Goal**: Create `@frnknstn/eslint-config` and root Prettier config.
- **Preconditions**: 0.1.
- **Files to create/modify**:
  - `tooling/eslint-config/package.json`
  - `tooling/eslint-config/index.js`
  - `eslint.config.js` (root)
  - `.prettierrc.json` (root)
- **Details**: `tooling/eslint-config/index.js` exports a flat-config array
  using `@eslint/js` recommended + `typescript-eslint` recommended, plus a
  rule disabling `@typescript-eslint/no-unused-vars` for `_`-prefixed
  identifiers. Root `eslint.config.js` re-exports it:
  `export { default } from '@frnknstn/eslint-config';`. `.prettierrc.json`:
  `{"semi": true, "singleQuote": true, "printWidth": 90, "trailingComma":
  "all"}`.
- **Acceptance criteria**: `pnpm dlx eslint --version` runs (tooling
  installed); running `npx eslint .` at root does not error on missing
  config (may report 0 files linted since no `src` exists yet).
- **Out of scope**: Do not add per-package `eslint` scripts yet.

### Step 0.4 — Vitest workspace base config

- **Goal**: Add a root Vitest workspace file so `turbo run test` can fan out
  to every package's own `vitest.config.ts`.
- **Preconditions**: 0.1.
- **Files to create/modify**:
  - `vitest.workspace.ts` (root)
- **Details**: `export default ['packages/*', 'packages/modules/*',
  'apps/*'];` (Vitest workspace glob referencing each package's own config).
- **Acceptance criteria**: `pnpm dlx vitest --version` runs. No test files
  exist yet so this step has no functional test to run; verify the file is
  syntactically valid TypeScript (`pnpm exec tsc --noEmit
  vitest.workspace.ts --moduleResolution bundler` or equivalent quick check).
- **Out of scope**: Do not create any package `vitest.config.ts` yet (done
  per-package in later steps).

### Step 0.5 — Scaffold `@frnknstn/core` package skeleton

- **Goal**: Create an empty, buildable, lintable, testable `@frnknstn/core`
  package with no runtime logic yet.
- **Preconditions**: 0.2, 0.3, 0.4.
- **Files to create/modify**:
  - `packages/core/package.json`
  - `packages/core/tsconfig.json`
  - `packages/core/tsup.config.ts`
  - `packages/core/vitest.config.ts`
  - `packages/core/src/index.ts`
  - `packages/core/src/index.test.ts`
- **Details**: `package.json`: `"name": "@frnknstn/core"`, `"version":
  "0.0.1"`, `"type": "module"`, `"main": "./dist/index.js"`, `"types":
  "./dist/index.d.ts"`, `"exports": {".": {"types": "./dist/index.d.ts",
  "import": "./dist/index.js"}}`, `"scripts": {"build": "tsup", "test":
  "vitest run", "lint": "eslint .", "typecheck": "tsc --noEmit"}`,
  `"dependencies": {"zod": "^3.23.0"}`, `"devDependencies"` includes
  `typescript`, `tsup`, `vitest`, `@frnknstn/tsconfig`,
  `@frnknstn/eslint-config` (all `workspace:*` for internal ones).
  `tsconfig.json` extends `@frnknstn/tsconfig/base.json`, sets `"outDir":
  "dist"`, `"rootDir": "src"`, `include: ["src"]`. `tsup.config.ts`: `entry:
  ['src/index.ts']`, `format: ['esm']`, `dts: true`, `clean: true`.
  `src/index.ts`: temporary placeholder `export const CORE_VERSION =
  '0.0.1';`. `src/index.test.ts`: a trivial Vitest test asserting
  `CORE_VERSION === '0.0.1'`.
- **Acceptance criteria**: `pnpm --filter @frnknstn/core build` succeeds and
  produces `packages/core/dist/index.js` + `.d.ts`.
  `pnpm --filter @frnknstn/core test` passes 1 test.
  `pnpm --filter @frnknstn/core lint` passes with 0 errors.
- **Out of scope**: No `Runtime`, `Module`, `Manifest`, or any real export
  yet — this step only proves the toolchain works end-to-end.

---

## Phase 1 — Runtime Core Foundations

### Step 1.1 — Core primitives: errors, ServiceToken

- **Goal**: Implement the base error hierarchy and `ServiceToken`.
  (Note: `CapabilityToken`/capability-based resolution is intentionally
  **not** part of the MVP — see [roadmap.md](roadmap.md) "Advanced
  Dependency Resolution" — do not implement it in this step.)
- **Preconditions**: 0.5.
- **Files to create/modify**:
  - `packages/core/src/errors.ts`
  - `packages/core/src/errors.test.ts`
  - `packages/core/src/services/token.ts`
  - `packages/core/src/services/token.test.ts`
  - `packages/core/src/index.ts` (add exports)
- **Details**: Implement exactly the error classes from
  [public-api.md](public-api.md) `## Errors` section: `FrnknstnError` (base,
  with `code: string`, constructor `(message: string, code: string)`),
  `ManifestValidationError(issues: ZodIssue[])` (`code =
  'MANIFEST_VALIDATION_ERROR'`), `MissingDependencyError(moduleId: string,
  missingDependencyId: string)` (`code = 'MISSING_DEPENDENCY'`),
  `CyclicDependencyError(cycle: string[])` (`code = 'CYCLIC_DEPENDENCY'`),
  `ModuleInitializationError(moduleId: string, cause: unknown)` (`code =
  'MODULE_INITIALIZATION_ERROR'`), `ServiceNotFoundError(tokenId: string)`
  (`code = 'SERVICE_NOT_FOUND'`), `ConfigValidationError(moduleId: string,
  issues: ZodIssue[])` (`code = 'CONFIG_VALIDATION_ERROR'`). Implement
  `createServiceToken<T>(id: string): ServiceToken<T>` returning `{ id }`
  (the `_type` field is compile-time only, never assigned). Export all of the
  above plus the `ServiceToken<T>` type from `src/index.ts`.
- **Details reference**: [public-api.md](public-api.md) `## Errors` and
  `### Services & Dependency Injection`.
- **Acceptance criteria**: `pnpm --filter @frnknstn/core test` passes,
  including new tests asserting: each error's `.code`, `.message`, and
  `instanceof FrnknstnError`; `createServiceToken('x').id === 'x'`; two
  tokens created with the same id are distinct objects but equal `.id`.
- **Out of scope**: No `ServiceRegistry`, no `ModuleDefinition` yet.

### Step 1.2 — ServiceRegistry implementation

- **Goal**: Implement the internal Service Registry with singleton/non-singleton
  resolution.
- **Preconditions**: 1.1.
- **Files to create/modify**:
  - `packages/core/src/services/registry.ts`
  - `packages/core/src/services/registry.test.ts`
- **Details**: Implement per
  [runtime-design.md](runtime-design.md) `### Service Registry` exactly:
  `register<T>(registration: ServiceRegistration<T>)`,
  `get<T>(token): T` (throws `ServiceNotFoundError` if unregistered),
  `tryGet<T>(token): T | undefined`, `dispose(): Promise<void>`. Singleton
  default `true`; cache the resolved value (or in-flight Promise, so
  concurrent `get()` calls for an async factory share one execution) keyed by
  `token.id`. `ServiceRegistration.factory` receives a `RuntimeContext`
  argument — for this step, since `RuntimeContext` doesn't exist yet, type
  the factory parameter as `unknown` internally with a `// TODO(1.5): type as
  RuntimeContext` comment, and adjust in Step 1.5 once `RuntimeContext` is
  defined. This is the one step in the plan where a temporary typing
  placeholder is explicitly allowed, because `ServiceRegistry` and
  `RuntimeContext` are mutually referential and must be built in a fixed
  order.
- **Acceptance criteria**: Tests cover: singleton factory called exactly
  once across two `get()` calls; `singleton: false` factory called once per
  `get()` call; `tryGet()` on unregistered token returns `undefined`; `get()`
  on unregistered token throws `ServiceNotFoundError` with the correct
  `tokenId`; async factories resolve correctly and are only invoked once
  even when `get()` is called twice before the first resolves.
- **Out of scope**: Do not export `ServiceRegistry` types from
  `src/index.ts` — this is an internal subsystem (see
  [runtime-design.md](runtime-design.md)).

### Step 1.3 — Module Registry + ModuleInstance state

- **Goal**: Implement the internal Module Registry tracking `ModuleInstance`
  state.
- **Preconditions**: 1.1.
- **Files to create/modify**:
  - `packages/core/src/modules/definition.ts`
  - `packages/core/src/modules/registry.ts`
  - `packages/core/src/modules/registry.test.ts`
  - `packages/core/src/index.ts` (export `ModuleDefinition`, `ModuleInstance`,
    `ModuleLifecycleState`, `ModuleExports`, `ModuleRoute`, `ComponentRef`
    types only — not the registry)
- **Details**: `definition.ts` declares the types exactly as in
  [public-api.md](public-api.md) `### Modules` (excluding
  `ModuleSetupContext`, which depends on `RuntimeContext` — add it in Step
  1.5). `registry.ts` implements `register(definition)` (stores
  `ModuleInstance` with `state: 'pending'`, `exports: undefined`),
  `setState(moduleId, state)`, `setExports(moduleId, exports)`,
  `get(moduleId)`, `all()`.
- **Acceptance criteria**: Tests cover: registering a definition creates a
  `pending` instance with `undefined` exports; `setState`/`setExports`
  update the stored instance; `get()` on unknown id returns `undefined`;
  `all()` returns every registered instance.
- **Out of scope**: No dependency resolution, no `setup()`/`dispose()`
  invocation yet.

### Step 1.4 — Dependency resolution algorithm

- **Goal**: Implement `resolveModuleOrder()` (topological sort with cycle/
  missing-dependency detection).
- **Preconditions**: 1.1.
- **Files to create/modify**:
  - `packages/core/src/resolver/dependency-order.ts`
  - `packages/core/src/resolver/dependency-order.test.ts`
  - `packages/core/src/index.ts` (export `resolveModuleOrder`)
- **Details**: Implement exactly the algorithm in
  [runtime-design.md](runtime-design.md) `### Dependency Resolver`
  (Kahn's algorithm, alphabetical tie-break, `MissingDependencyError` for
  unknown dependency ids, `CyclicDependencyError` listing remaining ids on
  a cycle).
- **Acceptance criteria**: `packages/core/src/resolver/dependency-order.test.ts`
  passes tests for: linear chain (`a→b→c` resolves to `[a,b,c]`); diamond
  dependency graph; no dependencies (alphabetical order); a manifest with a
  missing dependency throws `MissingDependencyError` with correct
  `moduleId`/`missingDependencyId`; a 2-node cycle and a 3-node cycle both
  throw `CyclicDependencyError`; the exact 3-module demo case from
  [manifest-spec.md](manifest-spec.md) (`notifications`, `search` with no
  deps, `dashboard` depending on `notifications`) resolves to
  `['notifications', 'search', 'dashboard']`.
- **Out of scope**: Do not wire this into `Runtime` yet (that's Step 2.4).

### Step 1.5 — RuntimeContext + createRuntime skeleton (manual modules, no manifest)

- **Goal**: Implement `RuntimeContext`, `RuntimeLifecycleState`, and a
  `createRuntime()`/`Runtime` that can start/dispose a manually-provided list
  of `ModuleDefinition`s (no `Manifest` parsing yet).
- **Preconditions**: 1.2, 1.3, 1.4.
- **Files to create/modify**:
  - `packages/core/src/context.ts`
  - `packages/core/src/lifecycle.ts`
  - `packages/core/src/logger.ts`
  - `packages/core/src/runtime.ts`
  - `packages/core/src/runtime.test.ts`
  - `packages/core/src/modules/definition.ts` (add `ModuleSetupContext`)
  - `packages/core/src/services/registry.ts` (replace the `unknown` factory
    param placeholder from Step 1.2 with `RuntimeContext`)
  - `packages/core/src/index.ts` (export `RuntimeContext`,
    `RuntimeLifecycleState`, `RuntimeOptions`, `Runtime`, `createRuntime`,
    `Logger`, `createConsoleLogger`)
- **Details**: Implement `Logger`/`createConsoleLogger` per
  [public-api.md](public-api.md). Implement `createRuntimeContext()` per
  [runtime-design.md](runtime-design.md) `### RuntimeContext construction`.
  For this step, since Manifest/ModuleLoader/config validation/experiments
  don't exist yet, implement a reduced `RuntimeOptions` accepting `modules:
  ModuleDefinition[]` directly (instead of `manifest`) and omit
  `RuntimeContext.experiments` (stub it as `undefined as unknown as
  ExperimentResolver` with a `// TODO(4.4)` comment — `ExperimentResolver`
  type does not exist until Phase 4; do not import
  `@frnknstn/experiments` yet). Implement the full `Runtime.start()`/
  `dispose()` algorithms from [runtime-design.md](runtime-design.md),
  restricted to: load nothing (definitions are already in memory), resolve
  order via `resolveModuleOrder()`, run `setup()`/`dispose()` in order,
  track `RuntimeLifecycleState`. Skip config validation (pass `{}` as
  `ctx.config` for every module) — that's Step 2.3.
- **Acceptance criteria**: `runtime.test.ts` covers: `createRuntime()`
  starts in `'created'`; `start()` transitions
  `created→resolving→initializing→ready` (assert via
  `onLifecycleChange` callback recording all transitions in order); a
  2-module dependency chain initializes in order (assert via a shared array
  each module's `setup()` pushes its id into); `getModule(id)` returns
  `state: 'ready'` and the `ModuleExports` after `start()`; `getService()`/
  `tryGetService()` resolve services registered via `RuntimeOptions.services`
  and via a module's own `services`; `dispose()` calls `dispose()` hooks in
  reverse order and ends in `'disposed'`; a `setup()` that throws leaves
  `Runtime.state === 'error'` and that module's state `'error'`, wrapped in
  `ModuleInitializationError`.
- **Out of scope**: No `Manifest`/`validateManifest`, no `ModuleLoader`, no
  per-module config validation, no experiments. `RuntimeOptions.manifest`
  does not exist yet in this step — it is introduced in Step 2.4, at which
  point `RuntimeOptions.modules` from this step is removed (this is a
  known, intentional internal API shape change between 1.5 and 2.4;
  `RuntimeOptions.modules` is never part of the public API in
  [public-api.md](public-api.md), so this is not a breaking public change).

---

## Phase 2 — Manifest & Configuration

### Step 2.1 — Manifest Zod schema + validateManifest

- **Goal**: Implement `manifestSchema` and `validateManifest()`.
- **Preconditions**: 1.1 (for `ManifestValidationError`).
- **Files to create/modify**:
  - `packages/core/src/manifest/schema.ts`
  - `packages/core/src/manifest/validate.ts`
  - `packages/core/src/manifest/validate.test.ts`
  - `packages/core/src/index.ts` (export `Manifest`, `ManifestModule`,
    `ManifestModuleEnvironmentOverride`, `ManifestServiceRef`,
    `manifestSchema`, `validateManifest`, `ModuleLoaderRef`)
- **Details**: Implement exactly per [manifest-spec.md](manifest-spec.md)
  `## Schema (Zod)` and `## Additional validation rules`, including the
  duplicate-module-id and duplicate-experiment-id checks. Note:
  `experimentDefinitionSchema` referenced inside `manifestSchema` should be
  defined here in `packages/core/src/manifest/schema.ts` (not imported from
  `@frnknstn/experiments`, to avoid a circular package dependency in this
  step — `@frnknstn/core` does not yet depend on `@frnknstn/experiments`;
  that dependency is introduced in Step 4.4). Duplicate the
  `ExperimentDefinition`/`ExperimentVariant` shape here; Step 4.4
  reconciles it with `@frnknstn/experiments`'s copy (both must stay
  structurally identical per [public-api.md](public-api.md) — this is
  flagged explicitly so the Step 4.4 implementer knows to check for drift).
- **Acceptance criteria**: Tests cover: the canonical demo manifest from
  [manifest-spec.md](manifest-spec.md) validates successfully; a manifest
  with `manifestVersion: 2` fails; a manifest with duplicate module ids
  fails with a `ManifestValidationError` mentioning both; a manifest with an
  experiment with only 1 variant fails; a manifest missing `app.id` fails.
- **Out of scope**: No environment override resolution yet (Step 2.2). No
  wiring into `Runtime` yet (Step 2.4).

### Step 2.2 — Environment override resolution

- **Goal**: Implement `resolveManifestForEnvironment()`.
- **Preconditions**: 2.1.
- **Files to create/modify**:
  - `packages/core/src/manifest/environment.ts`
  - `packages/core/src/manifest/environment.test.ts`
  - `packages/core/src/index.ts` (export `resolveManifestForEnvironment`,
    `ResolvedManifest`)
- **Details**: Implement exactly per [manifest-spec.md](manifest-spec.md)
  `## Environment override resolution` (shallow config merge, `enabled`
  override).
- **Acceptance criteria**: Tests cover: the canonical demo manifest's
  `search` module resolves `debounceMs: 0` for `environment: "development"`
  and `debounceMs: 250` for `environment: "production"`; a module with
  `environments.production.enabled = false` resolves `enabled: false` only
  for `"production"`; a module config key not present in the override is
  preserved from the base config (shallow merge, not replacement of the
  whole object) — assert with a 2-key config object where only 1 key is
  overridden.
- **Out of scope**: No deep merge. No config schema validation yet (that's
  2.3 — this step only merges raw, unvalidated config objects).

### Step 2.3 — Per-module config validation

- **Goal**: Implement `validateModuleConfig()`.
- **Preconditions**: 1.1, 2.2.
- **Files to create/modify**:
  - `packages/core/src/config/validate.ts`
  - `packages/core/src/config/validate.test.ts`
  - `packages/core/src/index.ts` (export `validateModuleConfig`)
- **Details**: Implement exactly per [runtime-design.md](runtime-design.md)
  `### Config Validator` and [configuration-system.md](configuration-system.md)
  `## Validation & defaults`.
- **Acceptance criteria**: Tests cover: a module with no `configSchema`
  returns `rawConfig ?? {}` unchanged; a module with a schema applies
  Zod `.default()` values for missing keys; invalid config throws
  `ConfigValidationError` with the correct `moduleId` and Zod `issues`.
- **Out of scope**: Not yet wired into `Runtime.start()` (Step 2.4).

### Step 2.4 — Wire manifest + config into Runtime

- **Goal**: Replace `RuntimeOptions.modules` (from Step 1.5) with
  `RuntimeOptions.manifest`, matching the final public API exactly, and run
  per-module config validation during `start()`.
- **Preconditions**: 1.5, 2.1, 2.2, 2.3.
- **Files to create/modify**:
  - `packages/core/src/runtime.ts`
  - `packages/core/src/runtime.test.ts`
- **Details**: `RuntimeOptions` now matches
  [public-api.md](public-api.md) exactly (`manifest: Manifest;
  environment?: string; ...`, no `modules` field). Inside `start()`: call
  `resolveManifestForEnvironment(manifest, environment)`, filter to enabled
  modules, and for now (until Step 2.5 adds `ModuleLoader`) require every
  `ManifestModule.loader` to be `{ type: 'static', module: ModuleDefinition
  }` — throw a plain `Error('DynamicImportModuleLoader not implemented until
  Step 2.5')` if `loader.type === 'import'` is encountered (temporary, and
  removed in 2.5). For each enabled module, call
  `validateModuleConfig(definition.configSchema, resolvedModuleEntry.config,
  moduleId)` before calling `setup()`, and pass the validated result as
  `ctx.config`.
- **Acceptance criteria**: Existing `runtime.test.ts` tests from Step 1.5
  are updated to pass `manifest` instead of `modules` (using `{ type:
  'static', module: ... }` loader refs) and still pass. New test: a module
  with an invalid `config` value in the manifest causes `start()` to reject
  with `ConfigValidationError` and `Runtime.state === 'error'`.
- **Out of scope**: `{ type: 'import' }` loader refs (Step 2.5).

### Step 2.5 — Module loaders (Static + DynamicImport)

- **Goal**: Implement `ModuleLoader`, `StaticModuleLoader`,
  `DynamicImportModuleLoader`, `createDefaultModuleLoader()`, and wire the
  default loader into `Runtime.start()`.
- **Preconditions**: 2.4.
- **Files to create/modify**:
  - `packages/core/src/modules/loader.ts`
  - `packages/core/src/modules/loader.test.ts`
  - `packages/core/src/runtime.ts`
  - `packages/core/src/index.ts` (export `ModuleLoader`, `StaticModuleLoader`,
    `DynamicImportModuleLoader`, `createDefaultModuleLoader`)
- **Details**: `StaticModuleLoader.load()` returns `ref.module` directly
  (async, resolves immediately). `DynamicImportModuleLoader.load()` calls
  `await import(ref.specifier)` and returns `ref.export ? mod[ref.export] :
  mod.default ?? Object.values(mod)[0]` — MVP convention: if no `export`
  name given, prefer a `default` export, else use the first named export
  found (documented here since it's a real implementation decision not
  fully pinned in public-api.md; module authors are encouraged to always
  set `export` explicitly or provide a `default` export to avoid relying on
  this fallback). `createDefaultModuleLoader()` returns an object whose
  `load()` dispatches on `ref.type`. Update `Runtime.start()` to use
  `options.moduleLoader ?? createDefaultModuleLoader()` and remove the
  Step-2.4 temporary throw for `{ type: 'import' }`.
- **Acceptance criteria**: Tests cover: `StaticModuleLoader` round-trips a
  `ModuleDefinition`; `DynamicImportModuleLoader` loads a real fixture
  module file (create `packages/core/src/modules/__fixtures__/sample-module.ts`
  exporting a named `ModuleDefinition`) via `import()` and returns it,
  both with and without `export` specified; `Runtime.start()` end-to-end
  test using a manifest with `{ type: 'import' }` loader referencing the
  fixture module succeeds.
- **Out of scope**: No remote/network module loading (see
  [roadmap.md](roadmap.md)).

---

## Phase 3 — Module System Completion

### Step 3.1 — Confirm setup/dispose lifecycle wiring (hardening + edge cases)

- **Goal**: Harden `Runtime.start()`/`dispose()` for edge cases not yet
  covered: idempotent `start()`, calling `dispose()` before `start()`
  completes, disabled modules being fully skipped.
- **Preconditions**: 2.5.
- **Files to create/modify**:
  - `packages/core/src/runtime.ts`
  - `packages/core/src/runtime.test.ts`
- **Details**: Per [runtime-design.md](runtime-design.md) `##
  Runtime.start() algorithm` step 1 and `## Runtime.dispose() algorithm`
  step 1: calling `start()` again while `state === 'ready'` resolves
  immediately without re-running any `setup()`; calling `dispose()` while
  `state === 'created'` transitions directly to `'disposed'` with no
  module hooks invoked; a manifest module with `enabled: false` (or
  environment-overridden to disabled) is excluded entirely from loading,
  resolution, and `getModule()` (returns `undefined`).
- **Acceptance criteria**: New tests for each of the three behaviors above
  pass; full existing test suite still passes.
- **Out of scope**: No new public API surface.

### Step 3.2 — Module-provided services end-to-end with dependency ordering

- **Goal**: Prove a module's `services` are available to a *later-initialized*
  dependent module's `setup()`, and unavailable to a module that initializes
  earlier and does not declare the dependency.
- **Preconditions**: 3.1.
- **Files to create/modify**:
  - `packages/core/src/runtime.test.ts`
- **Details**: Add a test with 3 in-memory `ModuleDefinition`s replicating
  the shape of the demo's `notifications`/`dashboard` relationship (no real
  demo packages yet — this is a Phase-3 unit test using inline fixtures):
  module `a` (no deps) registers service token `svcA`; module `b` depends on
  `a` and resolves `svcA` successfully in its `setup()`; module `c` has no
  dependency on `a` and calls `ctx.tryGetService(svcA)` — this must succeed
  too (services are visible to any module once registered, regardless of
  declared `dependencies` — `dependencies` only affects *init order*, per
  [module-spec.md](module-spec.md) "Module authoring checklist" item 4,
  which is a *convention*, not an enforced restriction). Add a second test
  where `c` initializes *before* `a` in resolution order (no dependency
  edge) and calls `tryGetService(svcA)` — this must return `undefined`
  (service not yet registered) to prove services become available only once
  their owning module's `setup()` has run.
- **Acceptance criteria**: Both new tests pass.
- **Out of scope**: No changes to public API.

### Step 3.3 — ModuleExports storage & retrieval hardening

- **Goal**: Confirm `routes`/`components`/arbitrary keys on `ModuleExports`
  round-trip correctly through `getModule().exports`.
- **Preconditions**: 3.1.
- **Files to create/modify**:
  - `packages/core/src/runtime.test.ts`
- **Details**: Add a test asserting a module returning `{ routes: [{ path:
  '/x', handler: SOME_MARKER }], components: { Foo: FOO_MARKER },
  customField: 42 }` from `setup()` is retrievable via
  `runtime.getModule('id')!.exports` with referential equality preserved
  (no cloning/serialization) for `handler`/`Foo`/`customField`.
- **Acceptance criteria**: Test passes.
- **Out of scope**: No changes to production code expected (this step is
  primarily a verification/regression-test step; only touch `runtime.ts` if
  a bug is found).

### Step 3.4 — `@frnknstn/core` public API surface freeze + package README

- **Goal**: Confirm `packages/core/src/index.ts` exports exactly the
  `@frnknstn/core` surface documented in [public-api.md](public-api.md), no
  more, no less, and document the package.
- **Preconditions**: 3.1, 3.2, 3.3.
- **Files to create/modify**:
  - `packages/core/src/index.ts`
  - `packages/core/README.md`
- **Details**: Line up every export in `index.ts` against
  [public-api.md](public-api.md)'s `## @frnknstn/core` section; add any
  missing re-export, remove any internal-only symbol accidentally exported
  (e.g. `InternalServiceRegistry`, `InternalModuleRegistry` must NOT be
  exported). `README.md`: package description, install command (`pnpm add
  @frnknstn/core`), and a minimal usage example (create a runtime with one
  static module, call `start()`, read a module's exports) — the example
  must use only symbols/signatures from [public-api.md](public-api.md).
- **Acceptance criteria**: `pnpm --filter @frnknstn/core build` succeeds;
  a new test `packages/core/src/index.test.ts` (extend the Step 0.5 file)
  asserts every symbol name listed in `public-api.md`'s `@frnknstn/core`
  section is present as a named export of `../dist/index.js` (a simple
  `Object.keys(await import('../dist/index.js'))` superset check is
  sufficient — do not hand-maintain a duplicate list in the test; import
  the list from a small shared fixture array in the test file itself).
- **Out of scope**: No new runtime behavior.

---

## Phase 4 — Experiment Engine

### Step 4.1 — Scaffold `@frnknstn/experiments` + types

- **Goal**: Create the package skeleton and the `ExperimentDefinition`/
  `ExperimentVariant`/`ExperimentAssignment` types + Zod schema.
- **Preconditions**: 0.2, 0.3, 0.4 (tooling only — this package has no
  dependency on `@frnknstn/core`).
- **Files to create/modify**:
  - `packages/experiments/package.json`
  - `packages/experiments/tsconfig.json`
  - `packages/experiments/tsup.config.ts`
  - `packages/experiments/vitest.config.ts`
  - `packages/experiments/src/index.ts`
  - `packages/experiments/src/schema.ts`
  - `packages/experiments/src/schema.test.ts`
- **Details**: Mirror the Step 0.5 package skeleton pattern, name
  `@frnknstn/experiments`, dependency on `zod` only. `schema.ts` implements
  `experimentDefinitionSchema` exactly per
  [experiment-engine.md](experiment-engine.md)/[manifest-spec.md](manifest-spec.md)
  (`experimentVariantSchema`, `experimentDefinitionSchema`, both exported;
  `ExperimentDefinition`/`ExperimentVariant` types via `z.infer`).
- **Acceptance criteria**: `pnpm --filter @frnknstn/experiments build`
  succeeds; `pnpm --filter @frnknstn/experiments test` passes a schema test
  validating the canonical demo manifest's `search-implementation`
  experiment definition.
- **Out of scope**: No hashing/resolver logic yet.

### Step 4.2 — Deterministic hashing + weighted selection

- **Goal**: Implement `hashSubjectToVariant()`.
- **Preconditions**: 4.1.
- **Files to create/modify**:
  - `packages/experiments/src/hash.ts`
  - `packages/experiments/src/hash.test.ts`
  - `packages/experiments/src/index.ts` (export `hashSubjectToVariant`)
- **Details**: Implement exactly per [experiment-engine.md](experiment-engine.md)
  `## Deterministic hashing algorithm` (FNV-1a + weighted cumulative
  selection).
- **Acceptance criteria**: Tests cover: same `(subjectId, salt, variants)`
  always returns the same variant across repeated calls; a 50/50 split over
  1000 distinct synthetic subject ids lands within 45–55% for each variant
  (statistical sanity check, not exact); a 3-variant `{1,1,1}` weight split
  over 3000 subject ids lands within a similarly reasonable tolerance
  (e.g. 28–38% each); changing `salt` while keeping `subjectId` fixed
  changes the result for at least some subject ids (i.e. salt actually
  affects the hash — assert by finding at least one subject id in a fixed
  test set of 100 where two different salts produce different variants).
- **Out of scope**: No override/fallback logic (Step 4.3).

### Step 4.3 — `createExperimentResolver`

- **Goal**: Implement `createExperimentResolver()`/`ExperimentResolver`.
- **Preconditions**: 4.2.
- **Files to create/modify**:
  - `packages/experiments/src/resolver.ts`
  - `packages/experiments/src/resolver.test.ts`
  - `packages/experiments/src/index.ts` (export `createExperimentResolver`,
    `ExperimentResolver`, `ExperimentResolverOptions`)
- **Details**: Implement exactly per [experiment-engine.md](experiment-engine.md)
  `## Experiment Resolver` (override map, fallback-to-first-variant when no
  subject id, `reason` tagging).
- **Acceptance criteria**: Tests cover: `assign()` with a known subject id
  returns `reason: 'hash'`; `override()` then `assign()` returns `reason:
  'override'` with the overridden variant regardless of hash; `clearOverride()`
  reverts to hash-based assignment; `assign()` with `getSubjectId` returning
  `undefined` and no explicit `subjectId` argument returns `reason:
  'fallback'` with the first declared variant; `assign()` on an unknown
  experiment id throws; `getAssignments()` returns one assignment per
  configured experiment.
- **Out of scope**: No wiring into `@frnknstn/core` yet (Step 4.4).

### Step 4.4 — Wire experiments into `@frnknstn/core`'s Runtime

- **Goal**: Add `@frnknstn/experiments` as a dependency of `@frnknstn/core`
  and populate `RuntimeContext.experiments` for real (removing the Step 1.5
  stub).
- **Preconditions**: 4.3, 3.4.
- **Files to create/modify**:
  - `packages/core/package.json` (add `@frnknstn/experiments: workspace:*`
    dependency)
  - `packages/core/src/runtime.ts`
  - `packages/core/src/context.ts`
  - `packages/core/src/manifest/schema.ts` (reconcile with
    `@frnknstn/experiments`'s `experimentDefinitionSchema` — re-export/reuse
    it instead of the Step 2.1 duplicate, per the note left in that step)
  - `packages/core/src/runtime.test.ts`
- **Details**: `Runtime` construction now builds one `ExperimentResolver`
  per Runtime instance via `createExperimentResolver({ experiments:
  manifest.experiments ?? [], getSubjectId: <see below> })`. For MVP,
  `getSubjectId` resolves via a well-known internal service token
  `currentSubjectIdServiceToken` (`createServiceToken<() => string |
  undefined>('frnknstn.currentSubjectId')`) that a Host Application may
  register via `RuntimeOptions.services`; if unregistered,
  `getSubjectId` returns `undefined` (yielding `reason: 'fallback'`
  assignments, which is acceptable MVP behavior, per
  [experiment-engine.md](experiment-engine.md) `## Wiring into the
  Runtime`). Export `currentSubjectIdServiceToken` from `@frnknstn/core`'s
  `src/index.ts` (this is an addition to the public API not spelled out
  verbatim in `public-api.md`'s original draft — update
  [public-api.md](public-api.md) in this step to add it under `###
  Services & Dependency Injection`, keeping the docs authoritative and in
  sync with code, per the project's consistency rule).
- **Acceptance criteria**: Test: a Runtime created with a manifest
  containing the `search-implementation` experiment and a registered
  `currentSubjectIdServiceToken` service returns a deterministic
  `reason: 'hash'` assignment from
  `runtime.getContext().experiments.assign('search-implementation')`;
  without registering that service, the same call returns `reason:
  'fallback'`. Full existing suite still passes.
- **Out of scope**: No experiment-related UI yet (Phase 5).

---

## Phase 5 — React Integration

### Step 5.1 — Scaffold `@frnknstn/react` + `RuntimeProvider`

- **Goal**: Create the package and implement `RuntimeProvider`, `useRuntime`,
  `useRuntimeContext`.
- **Preconditions**: 3.4, 4.4.
- **Files to create/modify**:
  - `packages/react/package.json`
  - `packages/react/tsconfig.json`
  - `packages/react/tsup.config.ts`
  - `packages/react/vitest.config.ts`
  - `packages/react/src/index.ts`
  - `packages/react/src/runtime-provider.tsx`
  - `packages/react/src/runtime-provider.test.tsx`
- **Details**: Package depends on `@frnknstn/core`, `@frnknstn/experiments`
  as regular dependencies, `react` (`^19.0.0`) as a peer dependency. Add
  `@testing-library/react` and `jsdom` as dev dependencies;
  `vitest.config.ts` sets `test.environment = 'jsdom'`. Implement
  `RuntimeProvider` exactly per [react-integration.md](react-integration.md)
  `## RuntimeProvider` (mount-once `start()` guard via `useRef`,
  fallback-while-not-ready, throw-on-error-state, Context provider).
  Implement `useRuntime()`/`useRuntimeContext()` reading that Context,
  throwing `Error('useRuntime() must be used within a RuntimeProvider')` (or
  the `useRuntimeContext` equivalent) when no provider is present.
- **Acceptance criteria**: Tests (React Testing Library) cover: renders
  `fallback` then `children` after a Runtime with an async `setup()`
  resolves; calling `useRuntime()` outside a provider throws the documented
  error; `RuntimeProvider` does not call `runtime.start()` twice when
  the component re-renders.
- **Out of scope**: No other hooks yet.

### Step 5.2 — `useService`, `useModule`, `useModuleConfig`

- **Goal**: Implement the remaining data-access hooks.
- **Preconditions**: 5.1.
- **Files to create/modify**:
  - `packages/react/src/hooks.ts`
  - `packages/react/src/hooks.test.tsx`
  - `packages/react/src/index.ts` (export new hooks)
- **Details**: Implement per [react-integration.md](react-integration.md)
  `## Hooks`, delegating to `useRuntimeContext().getService/getModule/
  getConfig`.
- **Acceptance criteria**: Tests cover each hook against a `RuntimeProvider`
  wrapping a Runtime with one module that registers a service and returns
  exports; `useModuleConfig` reflects the module's validated config.
- **Out of scope**: Experiment hooks (Step 5.3).

### Step 5.3 — `useExperiment`, `useExperimentVariant`

- **Goal**: Implement the experiment-facing hooks.
- **Preconditions**: 5.2.
- **Files to create/modify**:
  - `packages/react/src/hooks.ts`
  - `packages/react/src/hooks.test.tsx`
- **Details**: Implement per [react-integration.md](react-integration.md),
  delegating to `useRuntimeContext().experiments.assign(experimentId)`.
- **Acceptance criteria**: Test using a Runtime configured with the
  canonical `search-implementation` experiment and a registered
  `currentSubjectIdServiceToken` service asserts `useExperimentVariant`
  returns a stable `variantId`/`payload` matching
  `hashSubjectToVariant`'s direct output for the same subject id.
- **Out of scope**: No component-swapping UI yet (that's demonstrated in
  Phase 7's demo app, using these hooks).

### Step 5.4 — `RuntimeErrorBoundary`

- **Goal**: Implement the error boundary component.
- **Preconditions**: 5.1.
- **Files to create/modify**:
  - `packages/react/src/error-boundary.tsx`
  - `packages/react/src/error-boundary.test.tsx`
  - `packages/react/src/index.ts` (export `RuntimeErrorBoundary`)
- **Details**: Implement per [react-integration.md](react-integration.md)
  `## Error boundaries` (class component, `fallback(error, reset)` render
  prop, `reset()` clears caught-error state).
- **Acceptance criteria**: Tests cover: catches a thrown error from a child
  and renders `fallback`; clicking a "retry" button wired to `reset()`
  re-renders `children` (verify via a child that throws only once, tracked
  by a module-scoped counter in the test).
- **Out of scope**: No automatic Runtime re-creation on reset.

### Step 5.5 — `createLazyModuleComponent` + `ModuleComponent`

- **Goal**: Implement lazy component loading and generic module-component
  rendering.
- **Preconditions**: 5.2.
- **Files to create/modify**:
  - `packages/react/src/lazy-module-component.tsx`
  - `packages/react/src/lazy-module-component.test.tsx`
  - `packages/react/src/index.ts` (export `createLazyModuleComponent`,
    `ModuleComponent`, `ModuleComponentProps`)
- **Details**: Implement per [react-integration.md](react-integration.md)
  `## Lazy loading & Suspense` (`React.lazy` wrapper with a stable cache;
  `ModuleComponent` resolves
  `useModule(moduleId)?.exports?.components?.[name]`, throwing a plain
  `Error` if not found).
- **Acceptance criteria**: Tests cover: `ModuleComponent` renders a
  registered component by name; throws (caught by a wrapping
  `RuntimeErrorBoundary` in the test) when the name doesn't exist;
  `createLazyModuleComponent` returns a component usable inside `<Suspense>`
  that renders a fallback then the resolved component.
- **Out of scope**: No Next.js-specific behavior (Phase 6).

---

## Phase 6 — Next.js Integration

### Step 6.1 — Scaffold `@frnknstn/nextjs` + `loadManifest`

- **Goal**: Create the package and implement filesystem manifest loading.
- **Preconditions**: 5.1 (needs `@frnknstn/react` published in-workspace),
  2.1 (needs `validateManifest`).
- **Files to create/modify**:
  - `packages/nextjs/package.json`
  - `packages/nextjs/tsconfig.json`
  - `packages/nextjs/tsup.config.ts`
  - `packages/nextjs/vitest.config.ts`
  - `packages/nextjs/src/index.ts`
  - `packages/nextjs/src/load-manifest.ts`
  - `packages/nextjs/src/load-manifest.test.ts`
  - `packages/nextjs/src/__fixtures__/manifest.json` (copy of the canonical
    demo manifest for test purposes)
- **Details**: Depends on `@frnknstn/core`, `@frnknstn/react` (regular deps),
  `react`/`next` (peer deps, `next: ^15.0.0`). `loadManifest(path)` reads
  the file with `node:fs/promises`' `readFile`, `JSON.parse`s it, and calls
  `validateManifest()`.
- **Acceptance criteria**: Test loads the fixture manifest from disk and
  asserts the returned object matches the parsed JSON structurally, and
  that a missing file rejects with a clear error, and invalid JSON in the
  manifest content surfaces the `SyntaxError` (not swallowed).
- **Out of scope**: No server runtime/snapshot logic yet.

### Step 6.2 — `createServerRuntime`

- **Goal**: Implement `createServerRuntime()`.
- **Preconditions**: 6.1.
- **Files to create/modify**:
  - `packages/nextjs/src/server-runtime.ts`
  - `packages/nextjs/src/server-runtime.test.ts`
  - `packages/nextjs/src/index.ts` (export `createServerRuntime`)
- **Details**: `createServerRuntime(options: RuntimeOptions): Promise<Runtime>`
  calls `createRuntime(options)` then `await runtime.start()` then returns
  the started runtime (or rejects if `start()` rejects).
- **Acceptance criteria**: Test: given a manifest with one static module,
  `createServerRuntime()` returns a `Runtime` with `state === 'ready'`.
- **Out of scope**: No `getRuntime()`/`cache()` wiring yet — that's
  documented as an app-level pattern (see
  [nextjs-integration.md](nextjs-integration.md)) implemented directly in
  the demo app in Step 7.6, not as a package export (re-check
  [public-api.md](public-api.md): `getRuntime()` is listed as a public
  export — implement it in this step too, as a thin helper module-scoped
  memoization is NOT safe per-request; instead implement `getRuntime()`
  using React's `cache()` internally here, requiring `react` as a
  dependency of `@frnknstn/nextjs`, wrapping the *last runtime created by
  createServerRuntime in the current render* — concretely:
  `createServerRuntime` stores the runtime in an `AsyncLocalStorage`-free,
  request-scoped `cache()`-wrapped module-level function so `getRuntime()`
  can retrieve it. Implement `getRuntime()` as
  `cache(async () => { throw new Error('getRuntime() called before
  createServerRuntime() in this render'); })`-style guard replaced at
  runtime — see file-level comment in `server-runtime.ts` explaining this
  registration pattern, since it's a genuine implementation nuance).
- **Acceptance criteria (getRuntime)**: A test simulates calling
  `createServerRuntime()` then `getRuntime()` within the same synchronous
  `cache()` scope and asserts the same instance is returned; calling
  `getRuntime()` without a prior `createServerRuntime()` call in scope
  rejects with a clear error.

### Step 6.3 — Snapshot serialization & client reconstruction

- **Goal**: Implement `serializeRuntimeSnapshot()` and
  `createClientRuntimeFromSnapshot()`.
- **Preconditions**: 6.2, 4.4.
- **Files to create/modify**:
  - `packages/nextjs/src/snapshot.ts`
  - `packages/nextjs/src/snapshot.test.ts`
  - `packages/nextjs/src/index.ts` (export `RuntimeSnapshot`,
    `serializeRuntimeSnapshot`, `createClientRuntimeFromSnapshot`)
- **Details**: Implement exactly per
  [nextjs-integration.md](nextjs-integration.md) `## Snapshot & hydration`:
  `serializeRuntimeSnapshot` reads `environment`, `manifest`, each module's
  `state` via `getModule`, and `getContext().experiments.getAssignments()`.
  `createClientRuntimeFromSnapshot` creates a new `Runtime` via
  `createRuntime`, seeds experiment overrides from
  `snapshot.experimentAssignments` (via a service-token-based approach:
  register a `currentSubjectIdServiceToken` service in `options.services`
  is not sufficient for overrides — instead, after `createRuntime()`
  returns, call `runtime.getContext().experiments.override(a.experimentId,
  a.variantId)` for each snapshot assignment **before** calling
  `runtime.start()` — verify `RuntimeContext.experiments` is accessible
  before `start()` resolves for this to work; if not, adjust
  `runtime.ts`'s construction order so the `ExperimentResolver` exists
  as soon as `createRuntime()` returns, before `start()` — this must not
  regress step 4.4's tests), then calls `runtime.start()`.
- **Acceptance criteria**: Test: a server Runtime's assignment for
  `search-implementation` with a fixed subject id, snapshotted and then
  reconstructed via `createClientRuntimeFromSnapshot` with a *different*
  (or absent) subject id, still resolves to the **same** variant as the
  server (`reason: 'override'` on the client).
- **Out of scope**: No component rendering yet (Step 6.4).

### Step 6.4 — `RuntimeProviderServer`

- **Goal**: Implement the Server Component that bridges to
  `@frnknstn/react`'s `RuntimeProvider`.
- **Preconditions**: 6.3, 5.1.
- **Files to create/modify**:
  - `packages/nextjs/src/client-runtime-boundary.tsx`
  - `packages/nextjs/src/runtime-provider-server.tsx`
  - `packages/nextjs/src/index.ts` (export `RuntimeProviderServer`)
- **Details**: Implement exactly per
  [nextjs-integration.md](nextjs-integration.md) code samples
  (`ClientRuntimeBoundary` with `"use client"`, `useMemo`-wrapped
  `createClientRuntimeFromSnapshot`; `RuntimeProviderServer` as an async
  Server Component calling `serializeRuntimeSnapshot` and rendering
  `ClientRuntimeBoundary`).
- **Acceptance criteria**: Because this step mixes RSC + client boundaries,
  full behavior is verified in the demo app (Phase 7); for this step,
  acceptance is: `pnpm --filter @frnknstn/nextjs build` succeeds (tsup
  correctly handles the `"use client"` directive passthrough — configure
  `tsup.config.ts` with `banner`/`esbuildOptions` as needed to preserve
  directives, per tsup's documented React Server Components support), and
  `pnpm --filter @frnknstn/nextjs typecheck` passes.
- **Out of scope**: End-to-end browser verification (Phase 7).

---

## Phase 7 — Demo Application

### Step 7.1 — Scaffold `apps/demo-nextjs` (no modules yet)

- **Goal**: Create a minimal Next.js App Router app with the manifest file
  and root layout wired to `@frnknstn/nextjs`, but zero real modules (use an
  empty `modules: []`... note: `manifestSchema` requires `.min(1)` on
  `modules`, so use exactly one trivial inline static module with no
  `setup()` for this step, to be replaced/expanded in 7.2–7.5).
- **Preconditions**: 6.4.
- **Files to create/modify**:
  - `apps/demo-nextjs/package.json`
  - `apps/demo-nextjs/next.config.ts`
  - `apps/demo-nextjs/tsconfig.json`
  - `apps/demo-nextjs/vitest.config.ts`
  - `apps/demo-nextjs/manifest.json` (temporary single-module version)
  - `apps/demo-nextjs/app/runtime.ts`
  - `apps/demo-nextjs/app/layout.tsx`
  - `apps/demo-nextjs/app/page.tsx`
- **Details**: Wire `app/runtime.ts` and `app/layout.tsx` exactly per the
  code in [nextjs-integration.md](nextjs-integration.md) `## Server-side
  initialization` and `## Root layout wiring`. `app/page.tsx` renders a
  static "frnknstn demo" heading (no module UI yet).
- **Acceptance criteria**: `pnpm --filter @frnknstn/demo-nextjs build`
  (`next build`) succeeds; `pnpm --filter @frnknstn/demo-nextjs dev` serves
  the home page without server errors (manually verify via `curl
  localhost:3000` returns 200 — acceptable to check with `next build &&
  next start` in CI rather than `dev`).
- **Out of scope**: No demo modules yet.

### Step 7.2 — `@frnknstn/demo-module-notifications`

- **Goal**: Implement the notifications module package.
- **Preconditions**: 3.4 (core), 5.1–5.5 (react, for component exports).
- **Files to create/modify**:
  - `packages/modules/notifications/package.json`
  - `packages/modules/notifications/tsconfig.json`
  - `packages/modules/notifications/tsup.config.ts`
  - `packages/modules/notifications/vitest.config.ts`
  - `packages/modules/notifications/src/index.ts`
  - `packages/modules/notifications/src/module.ts`
  - `packages/modules/notifications/src/config.ts`
  - `packages/modules/notifications/src/service.ts`
  - `packages/modules/notifications/src/NotificationProvider.tsx`
  - `packages/modules/notifications/src/Toast.tsx`
  - `packages/modules/notifications/src/module.test.ts`
- **Details**: Implement exactly per [module-spec.md](module-spec.md)
  `### Notifications module` (`notificationServiceToken`,
  `notificationsConfigSchema` with `position`/`maxVisible` defaults,
  `notificationsModule` definition). `service.ts` implements a minimal
  pub/sub `NotificationService` (`notify(entry)`, `subscribe(listener)`
  returning an unsubscribe function). `NotificationProvider.tsx` renders
  `children` and mounts a `Toast` list fed by the service. `Toast.tsx`
  renders one notification entry, positioned via the module's `position`
  config (read via `useModuleConfig('notifications')`).
- **Acceptance criteria**: `pnpm --filter @frnknstn/demo-module-notifications
  test` passes: `notificationsModule.setup()` returns exports containing
  `NotificationProvider`/`Toast` and registers `notificationServiceToken`
  resolvable via a test `Runtime` (using `@frnknstn/core`'s `createRuntime`
  directly, `{ type: 'static' }` loader) that also confirms `notify()`/
  `subscribe()` work end-to-end.
- **Out of scope**: Not yet wired into the demo app's manifest (Step 7.5).

### Step 7.3 — `@frnknstn/demo-module-search`

- **Goal**: Implement the search module package with two interchangeable
  implementations.
- **Preconditions**: 3.4, 4.4, 5.1–5.5.
- **Files to create/modify**:
  - `packages/modules/search/package.json`
  - `packages/modules/search/tsconfig.json`
  - `packages/modules/search/tsup.config.ts`
  - `packages/modules/search/vitest.config.ts`
  - `packages/modules/search/src/index.ts`
  - `packages/modules/search/src/module.ts`
  - `packages/modules/search/src/SearchPage.tsx`
  - `packages/modules/search/src/ClassicSearch.tsx`
  - `packages/modules/search/src/InstantSearch.tsx`
  - `packages/modules/search/src/module.test.ts`
- **Details**: Implement exactly per [module-spec.md](module-spec.md)
  `### Search module`. `ClassicSearch.tsx`: a simple controlled `<input>` +
  "Search" button (submits on click/Enter only). `InstantSearch.tsx`: a
  controlled `<input>` that filters a small in-memory demo list on every
  keystroke, debounced via `debounceMs` from `useModuleConfig('search')`.
  `SearchPage.tsx` renders `useExperimentVariant<{ component: string
  }>('search-implementation')` and switches between them (this is the
  concrete implementation of the note left in
  [module-spec.md](module-spec.md) about client-side variant selection).
- **Acceptance criteria**: `pnpm --filter @frnknstn/demo-module-search test`
  passes: a config test asserting defaults
  (`placeholder: 'Search...'`, `debounceMs: 250`); a component test
  (React Testing Library) rendering `SearchPage` inside a test `Runtime`/
  `RuntimeProvider` configured with a forced `experiments.override(
  'search-implementation', 'instant')` and asserting `InstantSearch`'s
  distinguishing behavior (e.g. a `data-testid="instant-search"` root
  element) is present; same for `'classic'`.
- **Out of scope**: Not yet wired into the demo app's manifest.

### Step 7.4 — `@frnknstn/demo-module-dashboard`

- **Goal**: Implement the dashboard module, depending on notifications.
- **Preconditions**: 7.2.
- **Files to create/modify**:
  - `packages/modules/dashboard/package.json`
  - `packages/modules/dashboard/tsconfig.json`
  - `packages/modules/dashboard/tsup.config.ts`
  - `packages/modules/dashboard/vitest.config.ts`
  - `packages/modules/dashboard/src/index.ts`
  - `packages/modules/dashboard/src/module.ts`
  - `packages/modules/dashboard/src/DashboardPage.tsx`
  - `packages/modules/dashboard/src/widgets/RecentSearchesWidget.tsx`
  - `packages/modules/dashboard/src/widgets/NotificationsSummaryWidget.tsx`
  - `packages/modules/dashboard/src/module.test.ts`
- **Details**: Implement exactly per [module-spec.md](module-spec.md)
  `### Dashboard module` (`dependencies: ['notifications']`,
  `dashboardConfigSchema` with `widgets` enum array,
  `ctx.getService(notificationServiceToken)`). `DashboardPage.tsx` reads
  `widgets` via `useModuleConfig('dashboard')` and renders
  `<ModuleComponent moduleId="dashboard" name={...} />` for each configured
  widget name (mapping `'recent-searches'` →
  `'RecentSearchesWidget'`, `'notifications-summary'` →
  `'NotificationsSummaryWidget'`), and exports both widgets in
  `ModuleExports.components`. `RecentSearchesWidget` renders a static demo
  list (no real search history persistence — out of scope, see
  [nongoals.md](nongoals.md)). `NotificationsSummaryWidget` uses
  `useService(notificationServiceToken)` to show a live count of
  notifications sent.
- **Acceptance criteria**: `pnpm --filter @frnknstn/demo-module-dashboard
  test` passes: a `Runtime` test with both `notifications` and `dashboard`
  static modules confirms `dashboard`'s `setup()` runs only after
  `notifications`'s, and that `notify()` calls are reflected by
  `NotificationsSummaryWidget` (via React Testing Library +
  `RuntimeProvider`).
- **Out of scope**: Not yet wired into the demo app's manifest.

### Step 7.5 — Author the final canonical demo manifest

- **Goal**: Replace the Step 7.1 placeholder manifest with the full
  canonical manifest from [manifest-spec.md](manifest-spec.md), referencing
  all three real demo module packages via `{ type: 'import' }` loaders.
- **Preconditions**: 7.2, 7.3, 7.4.
- **Files to create/modify**:
  - `apps/demo-nextjs/manifest.json`
  - `apps/demo-nextjs/package.json` (add the three module packages plus
    `@frnknstn/core`, `@frnknstn/react`, `@frnknstn/nextjs`,
    `@frnknstn/experiments` as dependencies)
- **Details**: Copy the exact JSON from
  [manifest-spec.md](manifest-spec.md) `## Canonical example manifest`
  verbatim into `apps/demo-nextjs/manifest.json`. Each demo module package's
  `index.ts` must export its `ModuleDefinition` as a **named export**
  matching what `DynamicImportModuleLoader`'s no-`export`-specified fallback
  expects (prefer setting `loader.export` explicitly in the manifest to
  avoid relying on the fallback convention from Step 2.5 — update the
  manifest's three module entries to include an explicit `"export":
  "notificationsModule"` / `"searchModule"` / `"dashboardModule"` field,
  which is an allowed, backward-compatible manifest field per
  [manifest-spec.md](manifest-spec.md)'s schema).
- **Acceptance criteria**: A new integration test
  `apps/demo-nextjs/manifest.test.ts` calls `loadManifest()` on the real
  file and then `createServerRuntime()` with it (using
  `{ type: 'import' }` resolution against the real workspace packages) and
  asserts `runtime.state === 'ready'` and all three
  `getModule(id)?.state === 'ready'`.
- **Out of scope**: No UI verification yet (Step 7.6).

### Step 7.6 — Wire demo pages to real modules

- **Goal**: Replace the Step 7.1 placeholder `app/page.tsx` and add
  `app/search/page.tsx`, `app/dashboard/page.tsx`, rendering real module UI
  via `ModuleComponent`, and mount `NotificationProvider`/`Toast` globally.
- **Preconditions**: 7.5.
- **Files to create/modify**:
  - `apps/demo-nextjs/app/layout.tsx`
  - `apps/demo-nextjs/app/page.tsx`
  - `apps/demo-nextjs/app/search/page.tsx`
  - `apps/demo-nextjs/app/dashboard/page.tsx`
- **Details**: `layout.tsx` (inside `RuntimeProviderServer`/
  `ClientRuntimeBoundary`, which are Client Components) renders
  `<ModuleComponent moduleId="notifications" name="NotificationProvider">`
  wrapping `{children}`, with a `<ModuleComponent moduleId="notifications"
  name="Toast">` list. `app/page.tsx`: links to `/search` and `/dashboard`.
  `app/search/page.tsx`: renders `<ModuleComponent moduleId="search"
  name="SearchPage">`. `app/dashboard/page.tsx`: renders `<ModuleComponent
  moduleId="dashboard" name="DashboardPage">`.
- **Acceptance criteria**: `pnpm --filter @frnknstn/demo-nextjs build`
  succeeds; manual verification checklist (recorded in the README per Step
  7.7) confirms both pages render their respective module UI without
  console errors.
- **Out of scope**: No additional pages/routes.

### Step 7.7 — End-to-end verification & README walkthrough

- **Goal**: Add a smoke test and a written walkthrough proving the MVP's
  headline claims: runtime composition, dependency resolution, config
  injection, experiment assignment, and enabling/disabling/swapping via
  config only, with no rebuild of module code.
- **Preconditions**: 7.6.
- **Files to create/modify**:
  - `apps/demo-nextjs/e2e/manifest-toggle.test.ts`
  - `apps/demo-nextjs/README.md`
- **Details**: `manifest-toggle.test.ts` (Vitest, Node environment):
  (a) loads the real manifest, sets `dashboard.enabled = false` in a cloned
  in-memory copy (not the file on disk), builds a `Runtime` from it, and
  asserts `getModule('dashboard') === undefined` while `search`/
  `notifications` remain `'ready'` — proving disable-by-config;
  (b) clones the manifest again, forces
  `experiments[0].variants` order/weights to guarantee a specific variant
  for a fixed test subject id, builds a `Runtime`, registers a
  `currentSubjectIdServiceToken` service returning that fixed id, and
  asserts `getContext().experiments.assign('search-implementation')`
  matches the forced variant — proving deterministic assignment;
  (c) does the same with the *other* variant forced, and asserts the
  opposite result — together (b)+(c) prove "swapping implementations
  without rebuilding" at the runtime level (the React-level swap is already
  covered by Step 7.3's component test). `README.md` documents: how to run
  the app (`pnpm --filter @frnknstn/demo-nextjs dev`), where the manifest
  lives, and step-by-step instructions to reproduce (a)/(b)/(c) manually by
  editing `apps/demo-nextjs/manifest.json` and restarting the dev server —
  explicitly noting no module source file needs to change.
- **Acceptance criteria**: `pnpm --filter @frnknstn/demo-nextjs test`
  passes, including the new `manifest-toggle.test.ts` file. `pnpm build`
  and `pnpm test` succeed at the repo root (`turbo run build test`) —
  this is the final MVP acceptance gate.
- **Out of scope**: No automated browser/visual E2E testing (e.g.
  Playwright) — the Vitest-based runtime-level checks above plus the manual
  README walkthrough are the documented MVP verification bar; browser
  automation is left as a natural (but unscheduled) follow-up, not part of
  this plan.

---

## Summary table

| Phase | Steps | Focus |
|---|---|---|
| 0 | 0.1–0.5 | Monorepo tooling, empty buildable `core` package |
| 1 | 1.1–1.5 | Errors, ServiceRegistry, ModuleRegistry, dependency resolution, Runtime skeleton |
| 2 | 2.1–2.5 | Manifest schema, environment overrides, config validation, module loaders |
| 3 | 3.1–3.4 | Lifecycle hardening, service/exports end-to-end, public API freeze |
| 4 | 4.1–4.4 | Experiment schema, hashing, resolver, wiring into core |
| 5 | 5.1–5.5 | RuntimeProvider, data hooks, experiment hooks, error boundary, lazy loading |
| 6 | 6.1–6.4 | Manifest loading, server runtime, snapshot hydration, server/client bridge |
| 7 | 7.1–7.7 | Demo app + 3 modules + manifest + end-to-end verification |

39 steps total. See [STATUS.md](STATUS.md) for the live checklist.
