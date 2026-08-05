# Architecture Overview

## Package boundaries

```mermaid
graph TD
    subgraph "Framework-agnostic core"
        CORE["@frnknstn/core<br/>Runtime, Modules, Services,<br/>Manifest, Config, Resolver"]
        EXP["@frnknstn/experiments<br/>Assignment engine"]
    end

    subgraph "Framework integrations"
        REACT["@frnknstn/react<br/>RuntimeProvider, hooks,<br/>error boundary, lazy loading"]
        NEXT["@frnknstn/nextjs<br/>Server runtime init,<br/>snapshot hydration"]
    end

    subgraph "Demo application (apps/demo-nextjs)"
        APP["Next.js App Router app"]
        MSEARCH["@frnknstn/demo-module-search"]
        MDASH["@frnknstn/demo-module-dashboard"]
        MNOTIF["@frnknstn/demo-module-notifications"]
    end

    CORE --> EXP
    REACT --> CORE
    REACT --> EXP
    NEXT --> REACT
    NEXT --> CORE
    APP --> NEXT
    APP --> REACT
    MSEARCH -.loaded by manifest.-> APP
    MDASH -.loaded by manifest.-> APP
    MNOTIF -.loaded by manifest.-> APP
    MSEARCH --> CORE
    MDASH --> CORE
    MNOTIF --> CORE
```

**Dependency direction is strict and one-way**: `core` depends on nothing else in
the monorepo (only `zod` externally). `experiments` depends on nothing else in
the monorepo. `react` depends on `core` and `experiments` (for typed
`ExperimentAssignment`). `nextjs` depends on `react` and `core`. Demo modules
depend only on `core` (and, for UI, `react` — via `ComponentRef`/JSX types) and
declare no dependency on `nextjs` or on each other's packages (Module-to-Module
relationships are expressed only through the Manifest's `dependencies` field and
through Services — never through npm package imports). This is what makes the
Module system "framework-agnostic composition, not just an npm workspace" — a
Module never imports another Module's package directly.

## Composition flow (bird's-eye view)

```mermaid
flowchart LR
    A[manifest.json] -->|validateManifest| B[Manifest]
    B -->|resolveManifestForEnvironment| C[ResolvedManifest]
    C -->|createRuntime| D[Runtime: created]
    D -->|start: load + resolve deps| E[Runtime: resolving]
    E -->|topological order| F[Runtime: initializing]
    F -->|setup each module in order| G[Runtime: ready]
    G --> H[RuntimeContext exposed to app]
    H --> I["React components via useX() hooks"]
    H --> J["Server Components via getRuntime()"]
```

## Runtime internal subsystems

```mermaid
graph TD
    RT[Runtime]
    RT --> MR[Module Registry]
    RT --> SR[Service Registry]
    RT --> DR[Dependency Resolver]
    RT --> CFG[Config Validator]
    RT --> ER[Experiment Resolver]
    RT --> LOG[Logger]
    RT --> CTX[RuntimeContext facade]

    MR -->|holds| MI1[ModuleInstance: search]
    MR -->|holds| MI2[ModuleInstance: dashboard]
    MR -->|holds| MI3[ModuleInstance: notifications]

    CTX -.exposes.-> SR
    CTX -.exposes.-> MR
    CTX -.exposes.-> ER
    CTX -.exposes.-> CFG
```

`Runtime` is the only object a Host Application directly constructs
(`createRuntime()`); every other subsystem (Module Registry, Service Registry,
Dependency Resolver, Config Validator) is internal and accessed only through the
narrow `Runtime` / `RuntimeContext` public API described in
[public-api.md](public-api.md).

## Layered view

| Layer | Package(s) | Depends on | Knows about React? |
|---|---|---|---|
| Assignment | `@frnknstn/experiments` | (none) | No |
| Core runtime | `@frnknstn/core` | `zod`, `@frnknstn/experiments` | No |
| Framework binding | `@frnknstn/react` | `@frnknstn/core`, `@frnknstn/experiments`, `react` | Yes |
| Meta-framework binding | `@frnknstn/nextjs` | `@frnknstn/react`, `@frnknstn/core`, `next` | Yes |
| Modules (demo) | `@frnknstn/demo-module-*` | `@frnknstn/core` (+ `react` for UI-exporting modules) | Optional |
| Application | `apps/demo-nextjs` | everything above | Yes |

This layering is what makes the "later support Node.js services or other UI
frameworks" goal in [vision.md](vision.md) realistic: a Node.js service would
depend only on `@frnknstn/core` (+ `@frnknstn/experiments`), write Modules whose
`setup()` registers HTTP route handlers instead of React components in
`ModuleExports`, and never touch `@frnknstn/react`/`@frnknstn/nextjs` at all.

## Request lifecycle in the Next.js demo (high level)

```mermaid
sequenceDiagram
    participant Browser
    participant NextServer as Next.js Server (RSC)
    participant Runtime as @frnknstn/core Runtime
    participant Client as Client Runtime (hydrated)

    Browser->>NextServer: GET /dashboard
    NextServer->>Runtime: loadManifest() + createServerRuntime()
    Runtime->>Runtime: resolve deps, init modules (server-safe setup())
    Runtime-->>NextServer: Runtime (state: ready)
    NextServer->>NextServer: serializeRuntimeSnapshot(runtime)
    NextServer-->>Browser: HTML + embedded RuntimeSnapshot (RSC payload)
    Browser->>Client: hydrate <RuntimeProvider>
    Client->>Client: createClientRuntimeFromSnapshot(snapshot)
    Client-->>Browser: interactive dashboard, consistent module/experiment state
```

See [runtime-lifecycle.md](runtime-lifecycle.md) for the full boot → resolve →
init → ready → teardown sequence, and
[nextjs-integration.md](nextjs-integration.md) for the server/client boundary
details.
