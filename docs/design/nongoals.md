# Non-Goals (MVP)
##

These are explicitly **out of scope** for the MVP defined in
[mvp-implementation-plan.md](mvp-implementation-plan.md). Each entry states
why, and points to where the *future* version is discussed (if any) in
[roadmap.md](roadmap.md).

### Authentication

frnknstn has no concept of a logged-in user, session, or identity provider.
The `currentSubjectIdServiceToken` used by the experiment engine (see
[experiment-engine.md](experiment-engine.md)) is a Host-Application-supplied
function returning *some* opaque subject id string — how that id is obtained
(cookies, JWTs, an auth SDK) is entirely the Host Application's concern.
Adding a first-class auth/session module is not planned even post-MVP; it is
permanently out of scope for the *runtime* (a Host Application is free to
build an auth Module using frnknstn's Service/DI mechanism, but frnknstn
itself will never ship one).

### Databases / Persistence

The Runtime holds no persistent state of its own beyond in-memory Manifest/
Module/Service objects for the lifetime of a single `Runtime` instance.
Nothing is written to disk or a database by `@frnknstn/core`,
`@frnknstn/experiments`, `@frnknstn/react`, or `@frnknstn/nextjs`. A Module
may register a Service backed by a database, but that is entirely the
Module/Host Application's responsibility.

### Remote Configuration Server

MVP Manifests are loaded from a local file
(`loadManifest(path)` in `@frnknstn/nextjs`, or a plain in-memory object
passed to `createRuntime()`). No HTTP API, auth, or storage backend for
serving/versioning Manifests remotely is built. See
[roadmap.md](roadmap.md) "Remote Configuration" for the deferred future
design — deferred because it requires standing up and operating a real
service, which is a substantially different engineering effort than the
runtime itself, and the runtime's `Manifest`/`ModuleLoaderRef` types are
already source-agnostic so this can be added later without breaking changes.

### Analytics Implementation

frnknstn assigns and resolves Experiment variants
([experiment-engine.md](experiment-engine.md)) but never records exposure or
outcome events anywhere. It is assumed a separate analytics provider (e.g.
Adobe Analytics, Amplitude, a homegrown pipeline) is wired up by the Host
Application to observe `ExperimentAssignment`s (e.g. by calling
`getAssignments()` and forwarding them) and to correlate them with business
metrics. frnknstn will never ship an analytics SDK, dashboard, or
statistical-significance calculator — this is a permanent boundary, not
deferred work (documented here rather than in the roadmap because it is not
planned for any future version of frnknstn itself).

### User Interface for Editing Manifests

No Manifest editor UI exists in the MVP — Manifests are hand-authored JSON
files. See [roadmap.md](roadmap.md) "Visual Configuration Console" for the
deferred future design.

### Distributed Module Registry

MVP module loading is same-build/same-origin only
(`{ type: 'static' }` / `{ type: 'import' }`, see
[module-spec.md](module-spec.md)). No package registry, download mechanism,
or module signing exists. See [roadmap.md](roadmap.md) "Remote Module
Registry" for the deferred future design.

### Plugin Marketplace

No public catalog, permissions model, or sandboxing for third-party Modules
exists. See [roadmap.md](roadmap.md) "Marketplace" for the deferred future
design — explicitly gated on the Remote Module Registry and a dedicated
security review, neither of which are MVP work.

## Why these cuts are safe

Every non-goal above was chosen because the corresponding future capability
is **additive** to the MVP's core types (`Manifest`, `ModuleDefinition`,
`ModuleLoaderRef`, `ExperimentDefinition`) rather than requiring a
foundational redesign — see [tradeoffs.md](tradeoffs.md) for the specific
design decisions that keep these doors open (e.g. `ModuleLoaderRef` being a
discriminated union that already anticipates a future `'registry'` variant).
