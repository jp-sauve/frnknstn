# Open Questions

Genuinely unresolved questions, deliberately **not** blocking MVP
implementation. Each entry lists the options considered and why a decision
was deferred rather than made now. None of these should be "resolved" by an
implementing session without first updating this document and
[public-api.md](public-api.md) consistently.

## 1. Should `getSubjectId`/experiment-subject resolution be a first-class `RuntimeOptions` field?

**Context**: [experiment-engine.md](experiment-engine.md) wires up subject-id
resolution via a well-known internal service token
(`currentSubjectIdServiceToken`) rather than a dedicated `RuntimeOptions`
field, to avoid growing `RuntimeOptions`' shape in
[public-api.md](public-api.md) for a concern that only the experiment
subsystem needs.

**Options considered**:
- (a) Keep the current service-token indirection (status quo).
- (b) Add `RuntimeOptions.getSubjectId?: () => string | undefined` directly.
- (c) Make subject-id resolution per-experiment (respecting each
  experiment's `bucketBy` by calling different Host-supplied resolvers for
  `'userId'` vs `'sessionId'`).

**Why deferred**: Option (b) is simpler for common cases but conflates a
core-runtime concern with an experiment-only concern; option (c) is more
correct but adds API surface for a distinction (`userId` vs `sessionId`
resolvers) the MVP demo doesn't exercise (the demo only ever needs one kind
of subject id). Revisit once a real multi-tenant/multi-subject-type use case
exists.

## 2. Should `dispose()` teardown be strict (fail-fast) instead of best-effort?

**Context**: [runtime-design.md](runtime-design.md) `Runtime.dispose()`
algorithm swallows individual Module disposal errors into the Logger rather
than aborting/rethrowing.

**Options considered**:
- (a) Best-effort, log-and-continue (current MVP decision).
- (b) Fail-fast: stop at the first `dispose()` error and reject
  `Runtime.dispose()`, leaving remaining modules un-disposed.
- (c) Collect all disposal errors and reject with an aggregate error at the
  end (attempting every module's disposal regardless).

**Why deferred**: (a) is simplest and matches "best effort cleanup" being an
acceptable behavior for a short-lived demo/MVP context; (c) is likely the
right long-term answer (matches `Promise.allSettled` semantics) but needs an
`AggregateDisposalError` type not yet designed, and no MVP acceptance
criteria currently depend on strict teardown ordering guarantees. Revisit
once frnknstn is used for long-lived Node.js services where resource leaks
from swallowed disposal errors matter more.

## 3. Should Modules be able to declare whether `setup()` is server-only, client-only, or isomorphic?

**Context**: [nextjs-integration.md](nextjs-integration.md) currently
requires every Module's `setup()` to be safe to run in both the Next.js
server Runtime and the browser client Runtime, with authors manually
branching on `typeof window === 'undefined'` where needed.

**Options considered**:
- (a) No distinction in the type system; rely on author discipline (current
  MVP decision).
- (b) Add `ModuleDefinition.target?: 'server' | 'client' | 'isomorphic'`
  and have `@frnknstn/nextjs` skip `setup()` on the "wrong" side.
- (c) Split into `serverSetup`/`clientSetup` hooks.

**Why deferred**: The demo app's 3 Modules do not need this distinction
(none perform genuinely server-only work like filesystem access). Adding
(b)/(c) is a reasonable, additive future enhancement to `ModuleDefinition`
once a real Module needs it — introducing it speculatively now would add
untested surface area to `public-api.md`.

## 4. How should `manifestVersion` migrations work once a `2` is needed?

**Context**: [manifest-spec.md](manifest-spec.md) hard-codes
`manifestVersion: z.literal(1)`.

**Options considered**:
- (a) A `migrateManifest(input, targetVersion)` function performing
  sequential version-to-version transforms.
- (b) Multiple parallel Zod schemas (`manifestSchemaV1`, `manifestSchemaV2`,
  ...) with `validateManifest` auto-detecting `manifestVersion` and
  dispatching.
- (c) No migration support; require Manifests to be rewritten by hand for a
  new major manifest version.

**Why deferred**: There is only one manifest version in the MVP; designing
a migration system without a concrete `manifestVersion: 2` shape to migrate
*to* would be speculative. Revisit when the first breaking Manifest schema
change is actually needed (likely alongside Remote Configuration's
versioning needs, see [roadmap.md](roadmap.md)).

## 5. Should `dependencies` support optional dependencies in the MVP?

**Context**: [module-spec.md](module-spec.md) and
[runtime-design.md](runtime-design.md) treat every declared dependency as
required (`MissingDependencyError` if absent).

**Options considered**:
- (a) Required-only (current MVP decision).
- (b) `dependencies: Array<string | { id: string; optional: true }>` now,
  even though [roadmap.md](roadmap.md) already lists this as a future
  "Advanced Dependency Resolution" feature.

**Why deferred**: None of the 3 demo Modules need optional dependencies;
adding the union type now would complicate `resolveModuleOrder()`'s
signature and tests without a concrete MVP use case exercising it. Confirmed
intentionally deferred to [roadmap.md](roadmap.md) rather than pulled
forward.

## 6. Config merge: shallow vs. deep for environment overrides

**Context**: [configuration-system.md](configuration-system.md) documents a
deliberate shallow-merge decision for `environments[env].config`.

**Options considered**:
- (a) Shallow merge (current MVP decision).
- (b) Deep merge (recursive object merge; arrays replaced, not concatenated).
- (c) Deep merge with a configurable array strategy (replace/concat/dedupe).

**Why deferred**: (a) is unambiguous and easy to reason about; (b)/(c) raise
real semantic questions (does overriding one key of a nested object leave
sibling keys from the base config? what happens to arrays?) that aren't
worth solving without a concrete module needing nested-object environment
overrides. If this becomes a real pain point during Phase 7 module
authoring, revisit before considering the MVP complete — but as designed,
none of the 3 demo modules' configs are nested deeply enough to need it.

## 7. Should there be a formal `ServiceDisposable` contract for `Runtime.dispose()`?

**Context**: [runtime-design.md](runtime-design.md) notes disposal of
Service Registry singletons is "best-effort", with no required disposal
interface.

**Options considered**:
- (a) No contract; Services that need cleanup do it via their owning
  Module's `dispose()` hook instead (current MVP decision — the
  Notifications module's `service.ts`, e.g., has no cleanup needs in the
  MVP demo).
- (b) A `Symbol.asyncDispose`-based contract (aligning with TC39's explicit
  resource management proposal) that `ServiceRegistry.dispose()` checks for
  and calls automatically.

**Why deferred**: No MVP Service actually holds a disposable resource (no
open sockets/timers/file handles); introducing (b) now would be speculative
API surface. Revisit if/when a Module's Service genuinely needs it (likely
alongside a future networked module registry client, see
[roadmap.md](roadmap.md)).
