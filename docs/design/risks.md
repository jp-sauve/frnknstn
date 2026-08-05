# Risks

Technical and adoption risks for frnknstn, with mitigations. Organized by
category.

## Technical risks

### R1 — Dependency resolution order is a source of subtle bugs

**Risk**: A Module's `setup()` implicitly assumes its declared dependencies
have already run, but nothing stops it from also silently depending on a
*non-declared* module's Service (see
[runtime-design.md](runtime-design.md) — Services are visible to any Module
once registered, regardless of `dependencies`). If that non-declared
dependency happens to initialize earlier due to alphabetical tie-breaking,
the bug is invisible until manifest module ordering changes (e.g. a new
module is added whose id sorts differently).

**Mitigation**: [module-spec.md](module-spec.md)'s "Module authoring
checklist" documents the convention (declare `dependencies` for every
Service you consume). Longer-term mitigation: an opt-in lint/test helper
(future Developer Experience work, see [roadmap.md](roadmap.md)) that runs a
Module's `setup()` against a `ServiceRegistry` pre-populated with only its
*declared* dependencies' services, failing loudly if it calls
`getService()`/`tryGetService()` for anything else. Not built in the MVP;
documented here so it isn't forgotten.

### R2 — Determinism assumptions break under multi-instance/multi-region deployment

**Risk**: [experiment-engine.md](experiment-engine.md)'s hashing algorithm is
deterministic *given the same inputs*, but if different server instances
(or server vs. client) compute a different `subjectId` for the same real
user (e.g. one uses a cookie value, another falls back to an IP-based id),
assignments will diverge, defeating the entire point of deterministic
assignment.

**Mitigation**: [nextjs-integration.md](nextjs-integration.md)'s snapshot/
override mechanism (`createClientRuntimeFromSnapshot` seeding `override()`
calls from server-computed assignments) specifically exists to guarantee
client/server consistency regardless of how `getSubjectId()` behaves on each
side. The residual risk (two *server* instances disagreeing on subject id
before the client ever sees a snapshot) is a Host Application concern
(ensure `getSubjectId()`'s implementation is itself consistent, e.g. reading
the same signed cookie everywhere) — documented as a deployment
responsibility, not something the runtime can enforce.

### R3 — Manifest-driven composition can hide errors until runtime

**Risk**: Because Modules are wired together via string ids
(`dependencies`, Service token ids, `ModuleComponent`'s `moduleId`/`name`
props) rather than static imports, a typo or removed Module surfaces only
as a runtime error (`MissingDependencyError`, `ServiceNotFoundError`, or a
thrown "component not found" error from `ModuleComponent`), not a
compile-time TypeScript error.

**Mitigation**: MVP mitigates this partially via `validateManifest()`
running early (before any Module code executes) and via strongly-typed
`ServiceToken<T>`/`ModuleInstance<T>` generics giving compile-time safety
*once* a token/id is correctly referenced. Full static safety (e.g.
generating a union type of valid module ids from a given Manifest) is future
Developer Experience work (Type Generation, see [roadmap.md](roadmap.md)),
not solved in the MVP. Teams should treat `ManifestValidationError`/
`MissingDependencyError`/`ServiceNotFoundError` as CI-blocking test failures
(the acceptance criteria throughout
[mvp-implementation-plan.md](mvp-implementation-plan.md) enforce this via
Vitest coverage of these error paths for the demo Modules).

### R4 — `{ type: 'import' }` dynamic module loading has bundler-specific behavior

**Risk**: `DynamicImportModuleLoader`'s `import(specifier)` relies on the
host bundler (Next.js/Turbopack or webpack) correctly code-splitting and
resolving the specifier at build time; behavior can differ between dev and
production builds, and between bundlers, in ways `@frnknstn/core` cannot
fully control (it is bundler-agnostic by design, per
[vision.md](vision.md)).

**Mitigation**: The MVP's acceptance criteria (Step 2.5, 7.5 in
[mvp-implementation-plan.md](mvp-implementation-plan.md)) explicitly test
dynamic import resolution against real workspace packages, and Step 7.1's
build step uses `next build` (production mode) specifically to catch
dev/prod discrepancies before considering the MVP complete. No mitigation
exists yet for bundlers not tested against (e.g. Vite, Webpack directly) —
flagged as a known gap, not a blocker, since Next.js is the only MVP target
per the Technical Decisions in the original brief.

### R5 — Zod as a required runtime dependency affects bundle size

**Risk**: `@frnknstn/core` depends on `zod` (not just as a dev dependency),
so every Host Application pays Zod's bundle-size cost, including in Client
Components if any Manifest/config validation logic were ever imported
client-side.

**Mitigation**: By design (see [nextjs-integration.md](nextjs-integration.md)),
Manifest validation happens server-side only (`loadManifest`/
`createServerRuntime`); the client-side Runtime
(`createClientRuntimeFromSnapshot`) is constructed from an already-resolved
Manifest and does not re-run `validateManifest()`/schema `.safeParse()` on
the client in the MVP's documented flow — but `@frnknstn/core` as a whole
package is still a dependency of `@frnknstn/react` (a Client Component
package), so `zod` is not fully excluded from client bundles by the
package boundary alone. This is accepted as a known trade-off (see
[tradeoffs.md](tradeoffs.md)) rather than solved by e.g. splitting
`@frnknstn/core` into a `core` and `core/validation`-only-server subpath in
the MVP — a candidate follow-up if bundle size becomes a real concern.

## Adoption risks

### R6 — "Not a feature-flag library" positioning may confuse adopters

**Risk**: Teams searching for "feature flags for React" may find frnknstn,
expect a flag-dashboard experience, and be confused by the manifest/module/
DI model.

**Mitigation**: [vision.md](vision.md)'s prior-art comparison table and
explicit "What frnknstn is not" section exist specifically to set
expectations up front. The demo app's README ([mvp-implementation-plan.md](mvp-implementation-plan.md)
Step 7.7) walks through the composition/DI/experiment story concretely
rather than leading with "flags".

### R7 — Requiring every Module to declare a Zod schema is friction for simple modules

**Risk**: `configSchema` is optional, but the "typed config" value
proposition is weakest for Modules with trivial or no config, and authors
might skip schemas even when they'd help, or over-invest in schemas for
config that never changes.

**Mitigation**: [configuration-system.md](configuration-system.md) and
[module-spec.md](module-spec.md) treat `configSchema` as fully optional
(`validateModuleConfig` passes through raw config unchanged when absent);
this is accepted as reasonable friction, not a risk requiring an MVP
mitigation beyond documentation.

### R8 — Monorepo/tooling choices (pnpm + Turborepo + tsup + Vitest + Zod) may not match every adopter's existing stack

**Risk**: Teams already standardized on Nx, Yarn, or a different validation
library may see the prescribed toolchain as a barrier to adoption or
contribution.

**Mitigation**: None of `@frnknstn/core`'s *public API* requires any
specific host-application tooling — `Manifest`/`Runtime`/`ModuleDefinition`
are plain TypeScript; a consuming application can use any bundler/package
manager it likes. The prescribed toolchain in
[folder-structure.md](folder-structure.md) governs the frnknstn monorepo's
own development, not downstream consumers. This is stated explicitly here
so contributors don't conflate "how frnknstn is built" with "what frnknstn
requires you to use".
