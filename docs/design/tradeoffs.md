# Trade-offs

Key design trade-offs and the reasoning behind each choice. Where a decision
also appears in [open-questions.md](open-questions.md), that means the
*specific value chosen here* is settled for the MVP, but the *general
question* has room to evolve later.

## Explicit module-id dependencies vs. capability-based matching

**Chosen**: `dependencies: string[]` referencing concrete Module ids
(see [module-spec.md](module-spec.md), [runtime-design.md](runtime-design.md)).

**Alternative**: Capability tokens (`requires`/`provides` an abstract
contract, resolver picks whichever Module provides it).

**Why**: Concrete ids are simpler to reason about, debug, and test — a
`MissingDependencyError` names the exact missing Module, not an abstract
capability that could be satisfied by several possible Modules. Capability
matching adds real value (swap *which* Module provides a capability without
touching dependents) but also adds real complexity (tie-breaking when
multiple Modules provide the same capability, versioning capabilities
separately from Modules). Deferred to [roadmap.md](roadmap.md); the MVP's
`ModuleDefinition` shape doesn't preclude adding `requires`/`provides` later
as additive optional fields.

## Services resolved by string-keyed token id, not object identity

**Chosen**: `ServiceToken<T>.id: string` is the actual registry lookup key
([runtime-design.md](runtime-design.md) `### Service Registry`).

**Alternative**: Use the `ServiceToken` object itself (by reference) as the
`Map` key, so only the exact same token instance can resolve a registration
(more like DI containers such as InversifyJS's `Symbol`-based tokens created
once and imported everywhere).

**Why**: String ids let independently-versioned/independently-published
Modules agree on a shared Service contract by convention (a documented id
string) without needing to share a single npm dependency that exports the
token object. This matches the "OS shared library" analogy from
[vision.md](vision.md) — services are named contracts, not object
references. The trade-off: two unrelated Modules could accidentally collide
on the same string id and silently share a registration. Mitigation:
convention of namespacing ids (e.g. `"notifications.service"`,
`"frnknstn.currentSubjectId"`), documented in
[module-spec.md](module-spec.md) and used consistently in the demo Modules.

## Manifest config validated per-module (not one global schema)

**Chosen**: Each Module owns its own `configSchema`; there is no single
top-level typed schema for `manifest.config` as a whole (see
[configuration-system.md](configuration-system.md)).

**Alternative**: One global Zod schema (e.g. assembled as
`z.object({ moduleId1: schema1, moduleId2: schema2, ... })`) validated in
one pass.

**Why**: A single global schema requires a central place that statically
knows every Module's config shape — directly contradicting the
"independently developed Modules" goal (a new Module's config schema would
require modifying a shared file elsewhere). Per-module validation, run once
per Module during `Runtime.start()`, keeps each Module wholly self-contained.
Trade-off: config errors surface module-by-module during initialization
rather than all at once up front (see
[open-questions.md](open-questions.md) — batch validation was considered
and deferred).

## Shallow config merge for Environment Overrides

**Chosen**: `{ ...base.config, ...override.config }` — see
[configuration-system.md](configuration-system.md) and
[open-questions.md](open-questions.md) #6.

**Alternative**: Deep merge.

**Why**: Deep merge semantics for arrays are inherently ambiguous
(replace/concat/dedupe); shallow merge has one unambiguous behavior. Modules
needing environment-specific nested values can always restructure config to
avoid nesting, or override the whole nested object.

## Deterministic hashing (FNV-1a) instead of a cryptographic hash

**Chosen**: FNV-1a, 32-bit, non-cryptographic (see
[experiment-engine.md](experiment-engine.md)).

**Alternative**: SHA-256 (via Web Crypto / Node `crypto`) or a well-known
consistent-hashing library.

**Why**: Experiment assignment is not a security boundary — nothing bad
happens if a determined user reverse-engineers which bucket they're in.
FNV-1a is synchronous (no `await crypto.subtle.digest`), trivially portable
to other runtimes/languages, and fast enough to call on every render without
memoization concerns. A cryptographic hash would add async complexity (Web
Crypto's `subtle.digest` is Promise-based) for a use case that doesn't need
its guarantees.

## Two independent Runtime instances (server + client) rather than one shared instance

**Chosen**: `@frnknstn/nextjs` creates a full server-side `Runtime` per
request and a **separate** client-side `Runtime` from a serialized snapshot
(see [nextjs-integration.md](nextjs-integration.md)).

**Alternative**: Serialize the entire live server `Runtime` (Modules,
Services, everything) and "resume" the exact same instance in the browser.

**Why**: `ModuleExports`/Services frequently hold non-serializable values
(React components, functions, DOM-dependent state, open connections) — a
true single shared instance would require every Service/Module author to
guarantee serializability, which is an unreasonable constraint. Running
`setup()` twice (once per environment) is simple, mirrors how React Server
Components + Client Components already work (server renders once, client
hydrates by re-running its own component tree), and the snapshot/override
mechanism ([nextjs-integration.md](nextjs-integration.md)) specifically
patches the one place this would otherwise cause visible inconsistency
(experiment assignment).

## ESM-only, no CommonJS build

**Chosen**: All packages ship ESM only (see [public-api.md](public-api.md)
"Naming & stability conventions").

**Alternative**: Dual ESM+CJS builds (common for broad compatibility with
older tooling).

**Why**: The brief specifies "ESM only" as a fixed Technical Decision.
Dual-format builds roughly double `tsup` build configuration complexity and
risk "dual package hazard" bugs (two copies of a singleton-like module
loaded via different specifiers). Given Next.js 15/React 19 and Node
`>=20.11` are all ESM-first, this trade-off has low real-world cost for the
target audience.

## `zod` as a hard dependency of `@frnknstn/core` rather than a peer/optional dependency

**Chosen**: `zod` is a regular `dependencies` entry of `@frnknstn/core` (see
[folder-structure.md](folder-structure.md) Step 0.5 `package.json` details).

**Alternative**: Make schema validation pluggable (accept any
`{ safeParse(input): ... }`-shaped validator, or a peer dependency letting
the Host Application choose their own Zod version / an alternative like
Valibot).

**Why**: `manifestSchema`/`ConfigValidationError`/`ModuleDefinition.configSchema`
all reference `ZodType` directly in the public API
([public-api.md](public-api.md)) — making validation pluggable would mean
either genericizing every type over a validator library (significant
complexity for the MVP) or accepting a lowest-common-denominator interface
that loses Zod-specific features (`.default()`, detailed `ZodIssue`
messages) used throughout [configuration-system.md](configuration-system.md).
Zod was chosen (over Valibot/io-ts/ArkType) for its maturity, ecosystem size,
and the fact that its `.safeParse()` + `.default()` combination directly
implements the "validated, typed, with defaults" MVP requirement in one
call. Accepted cost: see Risk R5 in [risks.md](risks.md) (bundle size).

## Separate `@frnknstn/experiments` package instead of folding assignment logic into `@frnknstn/core`

**Chosen**: Experiment types/hashing/resolver live in their own package,
consumed by `@frnknstn/core` as a regular dependency (see
[architecture-overview.md](architecture-overview.md)).

**Alternative**: Put `ExperimentDefinition`/`createExperimentResolver`
directly in `@frnknstn/core`.

**Why**: Experiment assignment is conceptually independent of module
composition/DI (a Host Application could use frnknstn's experiment engine
standalone, without the rest of the Runtime, e.g. in a non-frnknstn Node.js
script generating a report of variant distributions). Keeping it a separate
package preserves that independent usability and keeps `@frnknstn/core`'s
own responsibility (composition, not experimentation) conceptually crisp,
at the cost of one extra published package and one extra internal
dependency edge (`core → experiments`) to maintain.

## No separate `@frnknstn/config` package

**Chosen**: Config schema/validation utilities live inside
`@frnknstn/core` (`src/config/validate.ts`), not a standalone package.

**Alternative**: A dedicated `@frnknstn/config` package, mirroring the
`@frnknstn/experiments` split above.

**Why**: Unlike experiments, config validation
(`validateModuleConfig`) has no meaningful standalone use case separate from
the Runtime — it only exists to feed `ModuleSetupContext.config`, and
`ManifestModule`/`Manifest` (config's data source) already live in
`@frnknstn/core`. Splitting it out would add a package with no independent
audience, purely for symmetry, which contradicts the
"avoid over-engineering" principle guiding this whole design package.
