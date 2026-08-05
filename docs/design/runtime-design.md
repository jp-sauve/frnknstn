# Runtime Design

This document specifies the internals of `@frnknstn/core`'s `Runtime` — the
framework-agnostic engine. All signatures referenced here match
[public-api.md](public-api.md) exactly.

## Responsibilities

1. Accept a validated, environment-resolved `Manifest` (or accept a raw
   `Manifest`-shaped object and validate it internally — `createRuntime()` calls
   `validateManifest()` if the input hasn't already gone through it; see
   [manifest-spec.md](manifest-spec.md)).
2. Load each enabled Module's `ModuleDefinition` via the configured
   `ModuleLoader`.
3. Resolve a valid initialization order from declared `dependencies`.
4. Validate each Module's config against its `configSchema`.
5. Run each Module's `setup()` in order, collecting `ModuleExports` and
   Module-registered `Service`s.
6. Expose a `RuntimeContext` for querying config/services/modules/experiments.
7. Track `RuntimeLifecycleState` and `ModuleLifecycleState` throughout.
8. On `dispose()`, run `dispose()` hooks in reverse init order.

## Internal subsystems

### Module Registry

An internal `Map<string, ModuleInstance>` plus the loaded
`Map<string, ModuleDefinition>`. Not exported; accessed only via
`Runtime.getModule()` / `RuntimeContext.getModule()`.

```ts
// packages/core/src/modules/registry.ts (internal, not exported from index.ts)
interface InternalModuleRegistry {
  register(definition: ModuleDefinition): void;
  setState(moduleId: string, state: ModuleLifecycleState): void;
  setExports(moduleId: string, exports: ModuleExports | undefined): void;
  get(moduleId: string): ModuleInstance | undefined;
  all(): ModuleInstance[];
}
```

### Service Registry

```ts
// packages/core/src/services/registry.ts (internal)
interface InternalServiceRegistry {
  register<T>(registration: ServiceRegistration<T>): void;
  get<T>(token: ServiceToken<T>): T; // throws ServiceNotFoundError
  tryGet<T>(token: ServiceToken<T>): T | undefined;
  dispose(): Promise<void>;
}
```

Resolution semantics:

- `singleton` (default `true`): `factory(ctx)` is invoked at most once; the
  resolved value (or in-flight `Promise`) is cached against the `ServiceToken`'s
  `id`.
- `singleton: false`: `factory(ctx)` runs on every `get()`/`tryGet()` call.
- Because `ServiceToken.id` is the actual lookup key (not object identity),
  two `createServiceToken<T>('same-id')` calls resolve to the same registration
  — this is intentional and lets independently-loaded Modules agree on a shared
  service contract by convention (documented, string) id, matching the "shared
  library" analogy from [vision.md](vision.md).
- Calling `getService()` for a token with no registration throws
  `ServiceNotFoundError`; `tryGetService()` returns `undefined` instead.

### Dependency Resolver

Implements Kahn's algorithm (BFS-based topological sort) over the graph of
enabled modules and their `dependencies: string[]`.

```ts
// packages/core/src/resolver/dependency-order.ts
export function resolveModuleOrder(
  modules: Array<{ id: string; dependencies: string[] }>,
): string[] {
  const byId = new Map(modules.map((m) => [m.id, m]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const m of modules) {
    inDegree.set(m.id, 0);
    dependents.set(m.id, []);
  }

  for (const m of modules) {
    for (const depId of m.dependencies) {
      const dep = byId.get(depId);
      if (!dep) {
        throw new MissingDependencyError(m.id, depId);
      }
      inDegree.set(m.id, (inDegree.get(m.id) ?? 0) + 1);
      dependents.get(depId)!.push(m.id);
    }
  }

  const queue = modules
    .filter((m) => inDegree.get(m.id) === 0)
    .map((m) => m.id)
    .sort(); // deterministic tie-break: alphabetical by module id

  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    order.push(id);
    for (const dependentId of dependents.get(id)!) {
      const next = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, next);
      if (next === 0) {
        queue.push(dependentId);
        queue.sort();
      }
    }
  }

  if (order.length !== modules.length) {
    const remaining = modules
      .map((m) => m.id)
      .filter((id) => !order.includes(id));
    throw new CyclicDependencyError(remaining);
  }

  return order;
}
```

Notes:

- **Missing dependency** (a module declares a dependency on an id that is not
  present among the *enabled* modules passed in) is detected while building the
  graph, before the sort runs, and throws `MissingDependencyError` immediately
  — this also naturally covers "depends on a disabled module", since disabled
  modules are filtered out of the `modules` array before this function is
  called (see `Runtime.start()` below).
- **Cyclic dependency** is detected when Kahn's algorithm terminates with
  `order.length < modules.length`: every id left with `inDegree > 0` is part of
  (or depends transitively on) a cycle. `CyclicDependencyError.cycle` lists
  those remaining ids (a superset of the true cycle, sufficient for
  diagnostics without a second graph traversal — full minimal-cycle
  extraction is not needed for MVP error messages).
- **Determinism**: ties are broken alphabetically by module id, so the same
  Manifest always resolves to the same order — required for reproducible
  Runtime behavior and stable test snapshots.

### Config Validator

```ts
// packages/core/src/config/validate.ts
export function validateModuleConfig<T>(
  schema: ZodType<T> | undefined,
  rawConfig: Record<string, unknown> | undefined,
  moduleId: string,
): T {
  if (!schema) return (rawConfig ?? {}) as T;
  const result = schema.safeParse(rawConfig ?? {});
  if (!result.success) {
    throw new ConfigValidationError(moduleId, result.error.issues);
  }
  return result.data;
}
```

See [configuration-system.md](configuration-system.md) for defaults and
environment-override merge order.

### RuntimeContext construction

`RuntimeContext` is a plain object (not a class) constructed once per `Runtime`
and reused across all Modules; only `getConfig()`/`getModule()` results vary by
caller. `ModuleSetupContext` extends it with `moduleId`, `config` (that
module's already-validated config), and `registerService()` (a closure bound to
that module's id, so services registered late are still attributable to the
registering module for diagnostics).

```ts
// packages/core/src/context.ts
function createRuntimeContext(deps: {
  manifest: Manifest;
  environment: string;
  services: InternalServiceRegistry;
  modules: InternalModuleRegistry;
  experiments: ExperimentResolver;
  logger: Logger;
  configs: Map<string, unknown>;
}): RuntimeContext {
  return {
    manifest: deps.manifest,
    environment: deps.environment,
    experiments: deps.experiments,
    logger: deps.logger,
    getConfig: <T>(moduleId: string) => deps.configs.get(moduleId) as T,
    getService: (token) => deps.services.get(token),
    tryGetService: (token) => deps.services.tryGet(token),
    getModule: (moduleId) => deps.modules.get(moduleId),
  };
}
```

## `Runtime.start()` algorithm

1. Guard: if `state !== 'created'`, and `state === 'ready'`, resolve
   immediately (idempotent); if `state` is `'error'`/`'disposed'`, throw.
2. Set `state = 'resolving'`; invoke `onLifecycleChange`.
3. Filter `manifest.modules` to those with `enabled !== false` for the current
   environment (after `resolveManifestForEnvironment` merge — see
   [configuration-system.md](configuration-system.md)).
4. For each enabled module entry, call `moduleLoader.load(entry.loader)` to get
   its `ModuleDefinition` (parallelizable; MVP runs them with `Promise.all`).
5. Call `resolveModuleOrder()` on the loaded definitions' `{ id, dependencies
   }` pairs.
6. Set `state = 'initializing'`; invoke `onLifecycleChange`.
7. For each module id in resolved order (strictly sequential, not
   parallelized — a module's `setup()` may assume its dependencies are already
   `ready`):
   a. Validate config via `validateModuleConfig()`.
   b. Register the module's static `services` (from `ModuleDefinition.services`)
      into the `ServiceRegistry`.
   c. Set that module's `ModuleInstance.state = 'initializing'`.
   d. Build its `ModuleSetupContext` (base `RuntimeContext` + `moduleId` +
      `config` + `registerService`).
   e. Call `setup(ctx)`. On success, store returned `ModuleExports` and set
      `state = 'ready'`. On thrown error, set `state = 'error'` for that module
      **and** the whole `Runtime`, and rethrow wrapped as
      `ModuleInitializationError`.
8. If all modules succeeded, set `Runtime.state = 'ready'`; invoke
   `onLifecycleChange`.

## `Runtime.dispose()` algorithm

1. Guard: no-op if already `'disposed'`/`'disposing'`.
2. Set `state = 'disposing'`.
3. For each initialized module, in **reverse** of the init order recorded
   during `start()`, call `dispose(ctx)` if defined, awaiting each in turn and
   swallowing individual disposal errors into the Logger (`logger.error`) so
   one Module's teardown failure doesn't block others — MVP decision, revisited
   if a future need for strict teardown ordering emerges (see
   [open-questions.md](open-questions.md)).
4. Dispose the `ServiceRegistry` (releases singleton instances that hold
   resources, if they expose a `dispose()`/`Symbol.asyncDispose` — MVP does not
   require services to implement any disposal contract; this is a best-effort
   `logger.warn` if a value looks disposable, not a hard requirement).
5. Set `state = 'disposed'`.

Full step-by-step sequence diagram: [runtime-lifecycle.md](runtime-lifecycle.md).
