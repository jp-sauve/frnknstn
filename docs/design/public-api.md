# Public API Surface (Authoritative)

This document is the **single source of truth** for every public export across
every `frnknstn` package. Every code example in every other document under
`docs/design/` must match the signatures here exactly. If you find a discrepancy
while implementing, this document wins — fix the other document.

Conventions used below:

- All packages are **ESM only**, built with `tsup`, targeting `Node >= 20.11` and
  `TypeScript >= 5.5`. No default exports anywhere — always named exports.
- Types that are safe to use across the framework-agnostic boundary live in
  `@frnknstn/core`. Framework-specific packages (`@frnknstn/react`,
  `@frnknstn/nextjs`) depend on `@frnknstn/core` (and `@frnknstn/react` for
  `@frnknstn/nextjs`), never the reverse.
- All errors extend the base `FrnknstnError` class and are exported from
  `@frnknstn/core`.

---

## `@frnknstn/core`

### Runtime creation & control

```ts
export interface RuntimeOptions {
  /** A manifest object that has already passed through validateManifest(), or a raw
   * object that createRuntime() will validate internally (see runtime-design.md). */
  manifest: Manifest;
  /** Deployment environment name, used to resolve Environment Overrides.
   * Defaults to `process.env.NODE_ENV ?? 'production'`. */
  environment?: string;
  /** Services the Host Application registers before any Module initializes. */
  services?: ServiceRegistration<unknown>[];
  /** Pluggable module loading strategy. Defaults to a loader that supports both
   * `{ type: 'static' }` and `{ type: 'import' }` ModuleLoaderRefs. */
  moduleLoader?: ModuleLoader;
  /** Structured logger. Defaults to createConsoleLogger('frnknstn'). */
  logger?: Logger;
  /** Called synchronously whenever `Runtime.state` changes. */
  onLifecycleChange?: (state: RuntimeLifecycleState) => void;
}

export function createRuntime(options: RuntimeOptions): Runtime;

export interface Runtime {
  readonly state: RuntimeLifecycleState;
  readonly manifest: Manifest;
  readonly environment: string;
  /** Runs dependency resolution + initializes all enabled modules in order.
   * Idempotent: calling start() when state is 'ready' resolves immediately. */
  start(): Promise<void>;
  /** Calls dispose() on every initialized module in reverse init order, then
   * releases the ServiceRegistry. */
  dispose(): Promise<void>;
  getContext(): RuntimeContext;
  getModule<T = unknown>(moduleId: string): ModuleInstance<T> | undefined;
  getService<T>(token: ServiceToken<T>): T;
  tryGetService<T>(token: ServiceToken<T>): T | undefined;
}

export type RuntimeLifecycleState =
  | 'created'
  | 'resolving'
  | 'initializing'
  | 'ready'
  | 'error'
  | 'disposing'
  | 'disposed';
```

### RuntimeContext

```ts
export interface RuntimeContext {
  readonly environment: string;
  readonly manifest: Manifest;
  /** Returns the validated, environment-resolved config for the given module id. */
  getConfig<T>(moduleId: string): T;
  getService<T>(token: ServiceToken<T>): T;
  tryGetService<T>(token: ServiceToken<T>): T | undefined;
  getModule<T = unknown>(moduleId: string): ModuleInstance<T> | undefined;
  readonly experiments: ExperimentResolver;
  readonly logger: Logger;
}
```

> `RuntimeContext.experiments` has type `ExperimentResolver`, defined in
> `@frnknstn/experiments`. `@frnknstn/core` depends on `@frnknstn/experiments` as a
> regular dependency (not a peer) because experiment resolution is part of the MVP
> core experience — see [tradeoffs.md](tradeoffs.md) for the rationale on why
> experiments are still a separate package despite this.

### Services & Dependency Injection

```ts
export interface ServiceToken<T> {
  readonly id: string;
  /** Phantom field: never assigned a value, exists only to carry T for inference. */
  readonly _type?: T;
}

export function createServiceToken<T>(id: string): ServiceToken<T>;

export interface ServiceRegistration<T> {
  token: ServiceToken<T>;
  factory: (ctx: RuntimeContext) => T | Promise<T>;
  /** Defaults to true. When false, factory() runs on every getService() call. */
  singleton?: boolean;
}
```

### Modules

```ts
export interface ModuleDefinition<TConfig = unknown> {
  id: string;
  version: string;
  /** Other module ids that must be initialized before this one. */
  dependencies?: string[];
  configSchema?: ZodType<TConfig>;
  /** Services this module contributes to the ServiceRegistry during setup(). */
  services?: ServiceRegistration<unknown>[];
  setup?: (
    ctx: ModuleSetupContext<TConfig>,
  ) => Promise<ModuleExports | void> | ModuleExports | void;
  dispose?: (ctx: ModuleSetupContext<TConfig>) => Promise<void> | void;
}

export interface ModuleSetupContext<TConfig = unknown> extends RuntimeContext {
  readonly moduleId: string;
  readonly config: TConfig;
  /** Registers an additional service at setup-time (in addition to the module's
   * static `services` array). Useful for services whose factory needs a value
   * computed during setup(). */
  registerService<T>(registration: ServiceRegistration<T>): void;
}

export interface ModuleExports {
  routes?: ModuleRoute[];
  components?: Record<string, ComponentRef>;
  [key: string]: unknown;
}

export interface ModuleRoute {
  path: string;
  /** Framework-specific component/handler reference; opaque to @frnknstn/core. */
  handler: unknown;
}

/** Opaque reference to a UI component; concrete shape is framework-specific.
 * @frnknstn/react defines ComponentRef = React.ComponentType<any>. */
export type ComponentRef = unknown;

export interface ModuleInstance<T = unknown> {
  readonly id: string;
  readonly version: string;
  readonly state: ModuleLifecycleState;
  readonly exports: T | undefined;
}

export type ModuleLifecycleState =
  | 'pending'
  | 'initializing'
  | 'ready'
  | 'error'
  | 'disposed';
```

### Module loading

```ts
export interface ModuleLoader {
  load(ref: ModuleLoaderRef): Promise<ModuleDefinition>;
}

export type ModuleLoaderRef =
  | { type: 'static'; module: ModuleDefinition }
  | { type: 'import'; specifier: string; export?: string };

export class StaticModuleLoader implements ModuleLoader {
  load(ref: ModuleLoaderRef): Promise<ModuleDefinition>;
}

export class DynamicImportModuleLoader implements ModuleLoader {
  load(ref: ModuleLoaderRef): Promise<ModuleDefinition>;
}

/** Default loader used when RuntimeOptions.moduleLoader is not supplied.
 * Dispatches to StaticModuleLoader or DynamicImportModuleLoader based on
 * ref.type. */
export function createDefaultModuleLoader(): ModuleLoader;
```

### Manifest

```ts
export const manifestSchema: ZodType<Manifest>;

export interface Manifest {
  manifestVersion: 1;
  app: { id: string; version: string };
  modules: ManifestModule[];
  services?: ManifestServiceRef[];
  experiments?: ExperimentDefinition[];
  config?: Record<string, unknown>;
}

export interface ManifestModule {
  id: string;
  /** Defaults to true. */
  enabled?: boolean;
  loader: ModuleLoaderRef;
  config?: Record<string, unknown>;
  environments?: Record<string, ManifestModuleEnvironmentOverride>;
}

export interface ManifestModuleEnvironmentOverride {
  enabled?: boolean;
  config?: Record<string, unknown>;
}

/** Declarative reference to a host-provided service the manifest expects to
 * exist by the time modules resolve. Documented fully in manifest-spec.md;
 * MVP only validates that the id is a non-empty string. */
export interface ManifestServiceRef {
  id: string;
  description?: string;
}

/** Validates raw input (e.g. parsed JSON) against manifestSchema.
 * Throws ManifestValidationError on failure. */
export function validateManifest(input: unknown): Manifest;

/** Produces a manifest with all `modules[].environments[environment]`
 * overrides merged in, `resolved: true` marker type, ready for createRuntime(). */
export function resolveManifestForEnvironment(
  manifest: Manifest,
  environment: string,
): ResolvedManifest;

export interface ResolvedManifest extends Manifest {
  readonly resolvedEnvironment: string;
}
```

### Dependency resolution

```ts
/** Computes a valid module initialization order.
 * Accepts the enabled ManifestModule entries paired with their loaded
 * ModuleDefinitions. Throws MissingDependencyError or CyclicDependencyError. */
export function resolveModuleOrder(
  modules: Array<{ id: string; dependencies: string[] }>,
): string[];
```

### Configuration

```ts
/** Validates raw config for a single module against its configSchema, merging
 * Zod-schema defaults. Throws ConfigValidationError. */
export function validateModuleConfig<T>(
  schema: ZodType<T> | undefined,
  rawConfig: Record<string, unknown> | undefined,
  moduleId: string,
): T;
```

### Logging

```ts
export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export function createConsoleLogger(namespace?: string): Logger;
```

### Errors

```ts
export class FrnknstnError extends Error {
  readonly code: string;
}

export class ManifestValidationError extends FrnknstnError {
  readonly issues: ZodIssue[];
}
export class MissingDependencyError extends FrnknstnError {
  readonly moduleId: string;
  readonly missingDependencyId: string;
}
export class CyclicDependencyError extends FrnknstnError {
  readonly cycle: string[];
}
export class ModuleInitializationError extends FrnknstnError {
  readonly moduleId: string;
  readonly cause: unknown;
}
export class ServiceNotFoundError extends FrnknstnError {
  readonly tokenId: string;
}
export class ConfigValidationError extends FrnknstnError {
  readonly moduleId: string;
  readonly issues: ZodIssue[];
}
```

---

## `@frnknstn/experiments`

```ts
export interface ExperimentDefinition {
  id: string;
  description?: string;
  variants: ExperimentVariant[];
  /** Defaults to 'userId'. */
  bucketBy?: 'userId' | 'sessionId';
  /** Defaults to the experiment id. Changing the salt reshuffles assignment. */
  salt?: string;
}

export interface ExperimentVariant {
  id: string;
  /** Relative weight; weights across variants need not sum to 100. */
  weight: number;
  payload?: unknown;
}

export interface ExperimentAssignment {
  experimentId: string;
  variantId: string;
  payload: unknown;
  reason: 'hash' | 'override' | 'fallback';
}

export interface ExperimentResolverOptions {
  experiments: ExperimentDefinition[];
  /** Pre-seeded manual overrides, e.g. from a query string or dev tool. */
  overrides?: Record<string, string>;
  /** Returns the current user/session id, or undefined if not yet known. */
  getSubjectId: () => string | undefined;
}

export function createExperimentResolver(
  options: ExperimentResolverOptions,
): ExperimentResolver;

export interface ExperimentResolver {
  assign(experimentId: string, subjectId?: string): ExperimentAssignment;
  getAssignments(subjectId?: string): ExperimentAssignment[];
  override(experimentId: string, variantId: string): void;
  clearOverride(experimentId: string): void;
}

/** Deterministic: same (subjectId, salt, variants) always returns the same
 * variant. Uses a 32-bit FNV-1a hash normalized to [0, 1) for weighted
 * selection. Exported for unit testing and for advanced host applications
 * that want to replicate assignment outside the resolver. */
export function hashSubjectToVariant(
  subjectId: string,
  salt: string,
  variants: ExperimentVariant[],
): ExperimentVariant;

export const experimentDefinitionSchema: ZodType<ExperimentDefinition>;
```

---

## `@frnknstn/react`

```tsx
export interface RuntimeProviderProps {
  runtime: Runtime;
  children: React.ReactNode;
  /** Rendered while runtime.state is 'created' | 'resolving' | 'initializing'.
   * Defaults to null. */
  fallback?: React.ReactNode;
}
export function RuntimeProvider(props: RuntimeProviderProps): React.JSX.Element;

export function useRuntime(): Runtime;
export function useRuntimeContext(): RuntimeContext;
export function useService<T>(token: ServiceToken<T>): T;
export function useModule<T = unknown>(
  moduleId: string,
): ModuleInstance<T> | undefined;
export function useModuleConfig<T>(moduleId: string): T;
export function useExperiment(experimentId: string): ExperimentAssignment;
export function useExperimentVariant<T = unknown>(
  experimentId: string,
): { variantId: string; payload: T };

export interface RuntimeErrorBoundaryProps {
  children: React.ReactNode;
  fallback: (error: Error, reset: () => void) => React.ReactNode;
}
export class RuntimeErrorBoundary extends React.Component<RuntimeErrorBoundaryProps> {}

/** Wraps React.lazy() with a stable cache key so the same loader always
 * returns the same lazy component reference across renders. */
export function createLazyModuleComponent<P extends object>(
  loader: () => Promise<{ default: React.ComponentType<P> }>,
): React.ComponentType<P>;

export interface ModuleComponentProps {
  moduleId: string;
  name: string;
  [prop: string]: unknown;
}
/** Resolves `name` from the target module's ModuleExports.components map and
 * renders it inside a <Suspense> boundary. Throws (caught by
 * RuntimeErrorBoundary) if the module or component is not found. */
export function ModuleComponent(
  props: ModuleComponentProps,
): React.JSX.Element;
```

---

## `@frnknstn/nextjs`

```ts
/** Reads a manifest from disk (JSON), validates it via validateManifest().
 * `path` is resolved relative to process.cwd(). */
export function loadManifest(path: string): Promise<Manifest>;

/** Creates and starts a Runtime, intended to be called once per request on
 * the server (typically memoized with React's cache()). */
export function createServerRuntime(options: RuntimeOptions): Promise<Runtime>;

/** A React `cache()`-wrapped accessor. Must be called after
 * createServerRuntime() has been invoked earlier in the same request's
 * render (see nextjs-integration.md for the required root-layout wiring). */
export function getRuntime(): Promise<Runtime>;

export interface RuntimeSnapshot {
  environment: string;
  manifest: Manifest;
  moduleStates: Record<string, ModuleLifecycleState>;
  experimentAssignments: ExperimentAssignment[];
}

/** Captures the minimal state needed to reconstruct client-side reactive
 * bindings (module states, experiment assignments) without re-running
 * server-only setup() logic in the browser. */
export function serializeRuntimeSnapshot(runtime: Runtime): RuntimeSnapshot;

/** Builds a client-side Runtime from a snapshot produced on the server.
 * Modules are still loaded and setup() still runs on the client (client
 * Modules commonly no-op in setup() when hydrating), but experiment
 * assignments and initial module state are seeded from the snapshot so the
 * client renders consistently with server output (no hydration mismatch). */
export function createClientRuntimeFromSnapshot(
  snapshot: RuntimeSnapshot,
  options?: Partial<RuntimeOptions>,
): Runtime;

/** Server Component. Serializes `runtime` via serializeRuntimeSnapshot() and
 * renders @frnknstn/react's <RuntimeProvider> (as a Client Component boundary)
 * around `children`, passing the snapshot down for hydration. */
export function RuntimeProviderServer(props: {
  runtime: Runtime;
  children: React.ReactNode;
}): Promise<React.JSX.Element>;
```

---

## Naming & stability conventions

- Exported **types/interfaces**: `PascalCase`. Exported **functions**: `camelCase`.
  Exported **classes**: `PascalCase`. React hooks: `useX` prefix, exported from
  `@frnknstn/react` only.
- No package exports a default export.
- All packages ship both `.d.ts` type declarations and ESM `.js` output from
  `tsup`; there is no CommonJS build (see [tradeoffs.md](tradeoffs.md)).
- Every exported error class name ends in `Error` and extends `FrnknstnError`.
- Pre-1.0 (the entire MVP phase, see [roadmap.md](roadmap.md)), all packages are
  versioned `0.x.y`; any exported symbol may change between minor versions. 1.0
  stability guarantees are out of scope for this design package.
