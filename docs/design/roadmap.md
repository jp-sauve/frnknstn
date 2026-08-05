# Roadmap (Post-MVP)

This document describes future architecture for capabilities explicitly
excluded from the MVP (see [nongoals.md](nongoals.md)). These are not
placeholders — each section states the problem, the shape of a plausible
solution, and why it's deferred. None of this is scheduled; it establishes
direction so MVP decisions (e.g. manifest shape, module interface) don't
foreclose it.

## Remote Configuration

**Problem**: MVP manifests are local files (`loadManifest(path)` reads from
disk). Production usage at scale wants manifests served from an API, with
versioning, rollback, caching, and offline fallback.

**Future shape**:

```ts
export interface RemoteManifestSource {
  fetch(appId: string, version?: string): Promise<Manifest>;
  subscribe?(appId: string, onUpdate: (manifest: Manifest) => void): () => void;
}
export function createRemoteManifestSource(config: {
  endpoint: string;
  cache?: ManifestCache;
}): RemoteManifestSource;
```

- **Versioning**: manifests gain a monotonic `revision` field; clients can
  pin to a `revision` for rollback.
- **Caching/offline**: a `ManifestCache` interface (get/set by
  `appId`+`environment`) backed by filesystem (Node) or `localStorage`/IndexedDB
  (browser), consulted when the network fetch fails.
- **Why deferred**: requires a server component (an API, auth, storage) that
  is explicitly out of MVP scope (see [nongoals.md](nongoals.md) — "remote
  configuration server"). The MVP's `Manifest` type and `validateManifest()`
  are designed to be source-agnostic already (`loadManifest` is one source
  among future many), so this is additive, not a breaking change.

## Visual Configuration Console

**Problem**: Editing a Manifest by hand (JSON) is fine for developers, not
for non-engineering stakeholders who want to toggle modules/experiments.

**Future shape**: A separate web application (not a frnknstn package) that:
reads/writes Manifests via the Remote Configuration API above, provides a
form-driven editor generated from each module's `configSchema` (Zod schemas
can be introspected to build UI — see Developer Experience's "schema
generation" below), and manages experiment variant weights with a live
preview.

**Why deferred**: This is an entire product surface (auth, RBAC, audit log,
a UI framework of its own) orthogonal to the runtime itself; building it
before the runtime's manifest shape has stabilized through real MVP usage
would risk designing the wrong editor for the wrong schema.

## Remote Module Registry

**Problem**: MVP module loading is `{ type: 'static' }` (in-memory) or
`{ type: 'import' }` (same-origin/same-build ES module specifier). Loading
Modules built and published independently (a true plugin ecosystem) requires
resolving a package from a registry, verifying its integrity, and checking
version compatibility.

**Future shape**:

```ts
export interface ModuleLoaderRef {
  // ...MVP variants, plus:
  type: 'registry';
  packageName: string;
  versionRange: string; // semver range
  integrity?: string; // subresource-integrity-style hash
}
export interface ModuleRegistryClient {
  resolve(packageName: string, versionRange: string): Promise<{ url: string; integrity: string }>;
}
```

- **Module signing**: published module bundles are signed (e.g. Sigstore or
  a simpler HMAC scheme with a registry-held key); `DynamicImportModuleLoader`
  variant for `'registry'` refs verifies the signature before evaluating the
  module.
- **Version compatibility**: `ModuleDefinition.version` (informational-only
  in MVP, per [module-spec.md](module-spec.md)) becomes load-bearing —
  dependents can declare `dependencies` with a semver range instead of a bare
  id, and the resolver checks compatibility, failing fast with a
  `VersionMismatchError` (not part of MVP's error set).
- **Why deferred**: introduces a trust boundary (loading and executing
  arbitrary third-party code) that needs a security model before it's
  responsible to build — see [risks.md](risks.md).

## Marketplace

**Problem**: A registry alone doesn't address discovery, permissions, or
trust between independent module authors and host applications.

**Future shape**: A catalog (web UI + API) of publicly listed Modules, each
declaring a manifest of **permissions** it needs (which Service tokens it
will attempt to resolve, whether it needs network access, etc.), and a
**sandboxing** strategy (e.g. running untrusted Modules' `setup()` inside a
restricted realm — a `ShadowRealm`/iframe/worker boundary — rather than the
host application's main realm) so a Host Application can safely allow-list
which permissions a third-party Module may exercise.

**Why deferred**: Requires the Remote Module Registry (above) plus a real
security review of the sandboxing approach; explicitly listed as out of MVP
scope (see [nongoals.md](nongoals.md) — "plugin marketplace").

## Advanced Dependency Resolution

**Problem**: MVP dependency resolution ([runtime-design.md](runtime-design.md))
is intentionally minimal: explicit `dependencies: string[]` by concrete
module id, topological sort, cycle/missing-dependency detection.

**Future shape**:

- **Version constraints**: `dependencies` entries become `{ id: string;
  versionRange?: string }`; resolution fails with a new
  `VersionMismatchError` if an enabled module's `version` doesn't satisfy a
  dependent's range.
- **Optional dependencies**: a module declares a dependency as
  `{ id: string; optional: true }` — if the target module is absent/disabled,
  resolution proceeds and the dependent's `ctx.getModule(id)` simply returns
  `undefined`, rather than throwing `MissingDependencyError`.
- **Capability matching**: reintroduces the `CapabilityToken<T>`,
  `requires`/`provides` shape sketched during early design (deliberately cut
  from the MVP `ModuleDefinition`, see [module-spec.md](module-spec.md)) —
  modules depend on an abstract capability id rather than a concrete module
  id, and the resolver picks whichever enabled module `provides` it (with a
  documented tie-break rule if more than one does).
- **Dependency graph visualization**: a CLI/DevTools feature (see Developer
  Experience below) rendering the resolved graph as a Mermaid diagram or
  interactive view.
- **Why deferred**: each of these adds real complexity to a currently
  simple, well-tested algorithm; the MVP's explicit-id-only model is
  sufficient to demonstrate and validate the core "compose from a manifest"
  value proposition first (see [tradeoffs.md](tradeoffs.md)).

## Hot Runtime Updates

**Problem**: MVP Runtimes are immutable once `start()`d — a new Manifest
means a new `Runtime` (or, on the client, a new page load / new
`createClientRuntimeFromSnapshot()` call).

**Future shape**:

```ts
export interface Runtime {
  // ...MVP surface, plus:
  applyManifest(nextManifest: Manifest): Promise<RuntimeUpdateResult>;
}
export interface RuntimeUpdateResult {
  added: string[];
  removed: string[];
  reinitialized: string[];
  unchanged: string[];
}
```

- Diffing the current Manifest against a new one to determine which Modules
  need `dispose()` (removed/disabled), which need fresh `setup()`
  (added/enabled or config-changed), and which are untouched.
- **Module unloading**: safely tearing down a Module's Services and UI
  without unmounting the entire Host Application (React-level: Modules whose
  UI is unmounted should be wrapped so React can reconcile the tree without a
  full remount elsewhere).
- **Incremental recomposition**: applying only the diff, not restarting the
  whole Runtime, to avoid visible flicker/state loss in unaffected Modules.
- **Why deferred**: correctness here is genuinely hard (partial teardown
  while dependents may still hold references to a disposed Service) and
  depends on Remote Configuration's "subscribe" capability actually pushing
  updates; building this against a static, MVP-local Manifest would be
  solving a problem the MVP doesn't yet have.

## Experimentation (Advanced)

**Problem**: MVP experiments ([experiment-engine.md](experiment-engine.md))
support only weighted deterministic assignment + manual override — no
targeting, no rollout curves, no scheduling.

**Future shape**:

- **Targeting rules**: `ExperimentDefinition.targeting?: TargetingRule[]`,
  each rule a simple predicate (`{ attribute: string; operator: 'eq' |
  'in' | ...; value: unknown }`) evaluated against a subject-attributes
  object the Host Application supplies.
- **Audience segmentation**: named, reusable sets of targeting rules
  referenced by id across multiple experiments.
- **Multivariate testing**: MVP already supports N variants with independent
  weights (not limited to A/B) — "multivariate" here specifically means
  *combinatorial* experiments (independently assigning several factors and
  crossing them), which needs a distinct `MultivariateExperimentDefinition`
  shape, deferred.
- **Progressive rollout**: a variant's effective weight ramps over time
  (`{ rolloutStart: string; rolloutEnd: string; targetWeight: number }`)
  rather than being fixed.
- **Kill switches**: an experiment-level `enabled: false` that force-routes
  every subject to a designated `controlVariantId` without changing the
  Manifest's variant list (useful for incident response).
- **Scheduled activation**: `activationWindow?: { start: string; end?:
  string }` on an `ExperimentDefinition`.
- **Why deferred**: MVP's job is to prove deterministic assignment + runtime
  component selection works end-to-end; targeting/segmentation/rollout are
  additive fields on the same `ExperimentDefinition` shape and don't require
  changing `hashSubjectToVariant`'s core algorithm.

## Observability

**Problem**: MVP has a `Logger` and lifecycle callbacks, but no structured
diagnostics, tracing, or reporting.

**Future shape**:

- **Runtime diagnostics endpoint/API**: a snapshot of current
  `RuntimeLifecycleState`, every `ModuleInstance`, every resolved
  `ExperimentAssignment`, exposed for debugging (building on
  `RuntimeSnapshot`, already introduced in `@frnknstn/nextjs` for hydration —
  see [nextjs-integration.md](nextjs-integration.md)).
- **Dependency visualization**: see Advanced Dependency Resolution above.
- **Performance metrics**: per-module `setup()`/`dispose()` timing, exposed
  via `onLifecycleChange` or a new `onModuleTiming` callback.
- **Module lifecycle tracing**: structured, correlated log events (already
  partially possible via the MVP `Logger`, formalized with trace ids).
- **Manifest validation reports**: a CLI command producing a human-readable
  report of every validation issue, environment-by-environment, rather than
  the first `ManifestValidationError` thrown.
- **Why deferred**: valuable, but secondary to correctness of the core
  composition/resolution/config/experiment mechanics that the MVP
  establishes first.

## Developer Experience

**Problem**: MVP module/manifest authoring is entirely hand-written
TypeScript/JSON.

**Future shape**:

- **CLI** (`frnknstn` binary): `frnknstn new module <id>` scaffolding,
  `frnknstn validate manifest.json`, `frnknstn dev` (runs a local Runtime
  with hot-reload of manifest changes, once Hot Runtime Updates exists).
- **Scaffolding**: generator templates for new Modules matching the
  structure in [folder-structure.md](folder-structure.md).
- **Manifest generation**: a builder API (`defineManifest({...})`) providing
  autocomplete over known module ids/config shapes in a given workspace,
  compiling down to the same JSON `Manifest` shape.
- **Schema generation**: deriving a JSON Schema from each module's Zod
  `configSchema` (via `zod-to-json-schema` or similar) for the Visual
  Configuration Console.
- **Documentation generation**: a `frnknstn docs` command producing a static
  site listing every Module in a workspace, its config schema, and its
  declared dependencies/services.
- **Type generation**: generating a single ambient `.d.ts` mapping module id
  strings to their `ModuleExports` shape, so `getModule('search')` can be
  fully typed without a manual generic argument.
- **Runtime inspector / Developer tools**: a browser extension or in-app
  overlay (dev-mode only) visualizing the current Runtime state, built on
  the Observability APIs above.
- **Why deferred**: all of these are productivity multipliers on top of a
  stable core API; building them against the MVP's still-settling
  `public-api.md` would risk churn. They are listed here specifically so
  future planning sessions don't need to reinvent this list.
