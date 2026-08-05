# Runtime Lifecycle

End-to-end lifecycle: boot → resolve → init → ready → teardown, for both the
`Runtime` (`RuntimeLifecycleState`) and each `Module`
(`ModuleLifecycleState`), matching [public-api.md](public-api.md) and the
algorithms in [runtime-design.md](runtime-design.md).

## Runtime state machine

```mermaid
stateDiagram-v2
    [*] --> created: createRuntime()
    created --> resolving: start()
    resolving --> initializing: modules loaded,\ndependency order resolved
    resolving --> error: MissingDependencyError\nCyclicDependencyError
    initializing --> ready: every module setup() succeeded
    initializing --> error: ModuleInitializationError\nConfigValidationError
    ready --> disposing: dispose()
    error --> disposing: dispose()
    disposing --> disposed: all dispose() hooks settled
    disposed --> [*]
```

## Module state machine

```mermaid
stateDiagram-v2
    [*] --> pending: module discovered\n(loaded, not yet initialized)
    pending --> initializing: dependencies ready,\nconfig validated
    initializing --> ready: setup() resolved
    initializing --> error: setup() threw
    ready --> disposed: dispose() settled\n(Runtime teardown)
    error --> disposed: dispose() attempted\n(best-effort, see runtime-design.md)
```

## Full sequence: boot → ready (demo app, 3 modules)

```mermaid
sequenceDiagram
    participant Host as Host Application
    participant RT as Runtime
    participant Loader as ModuleLoader
    participant Resolver as Dependency Resolver
    participant Notif as notifications module
    participant Search as search module
    participant Dash as dashboard module

    Host->>RT: createRuntime({ manifest, environment })
    Note right of RT: state = created
    Host->>RT: start()
    Note right of RT: state = resolving
    RT->>Loader: load(notifications.loader)
    RT->>Loader: load(search.loader)
    RT->>Loader: load(dashboard.loader)
    Loader-->>RT: 3 ModuleDefinitions
    RT->>Resolver: resolveModuleOrder([...])
    Resolver-->>RT: [notifications, search, dashboard]
    Note right of RT: state = initializing
    RT->>Notif: validate config, setup(ctx)
    Notif-->>RT: ModuleExports (NotificationProvider, Toast)\n+ registers notificationService
    Note right of RT: notifications.state = ready
    RT->>Search: validate config, setup(ctx)
    Search->>RT: ctx.experiments.assign('search-implementation')
    RT-->>Search: ExperimentAssignment
    Search-->>RT: ModuleExports (SearchPage, ...)
    Note right of RT: search.state = ready
    RT->>Dash: validate config, setup(ctx)
    Dash->>RT: ctx.getService(notificationServiceToken)
    RT-->>Dash: NotificationService instance
    Dash-->>RT: ModuleExports (DashboardPage)
    Note right of RT: dashboard.state = ready
    Note right of RT: state = ready
    RT-->>Host: start() resolves
```

## Full sequence: teardown

```mermaid
sequenceDiagram
    participant Host as Host Application
    participant RT as Runtime
    participant Dash as dashboard module
    participant Search as search module
    participant Notif as notifications module

    Host->>RT: dispose()
    Note right of RT: state = disposing
    RT->>Dash: dispose(ctx)
    Dash-->>RT: settled
    Note right of RT: dashboard.state = disposed
    RT->>Search: dispose(ctx)
    Search-->>RT: settled
    Note right of RT: search.state = disposed
    RT->>Notif: dispose(ctx)
    Notif-->>RT: settled
    Note right of RT: notifications.state = disposed
    RT->>RT: dispose ServiceRegistry
    Note right of RT: state = disposed
    RT-->>Host: dispose() resolves
```

Note the reverse order (`dashboard → search → notifications`) — the mirror
image of init order, so a module's `dispose()` can still safely call services
its dependencies provided (dashboard disposes while `notifications`'s service
is still live; `notifications` disposes last).

## Error paths

| Failure | Detected during | Runtime ends in | Module ends in |
|---|---|---|---|
| Manifest fails schema validation | Before `createRuntime()`/at `start()` entry | N/A — `ManifestValidationError` thrown synchronously, `Runtime` never reaches `resolving` | N/A |
| Module declares dependency on a disabled/unknown module id | `resolving` | `error` | The declaring module never leaves `pending` |
| Dependency graph has a cycle | `resolving` | `error` | All modules in the cycle never leave `pending` |
| Module config fails its `configSchema` | `initializing`, for that module | `error` | That module: `initializing → error`. Modules already `ready` stay `ready` (not retroactively torn down — see below) |
| Module's `setup()` throws | `initializing`, for that module | `error` | That module: `initializing → error` |

When a module fails during `initializing`, `Runtime.start()`'s returned
Promise rejects with the specific error (`ConfigValidationError` or
`ModuleInitializationError`), and `Runtime.state` becomes `'error'`
immediately — modules already `'ready'` are **not** automatically disposed;
the Host Application must call `runtime.dispose()` explicitly if it wants to
release them (MVP keeps error recovery simple and explicit rather than
attempting automatic rollback — see [open-questions.md](open-questions.md)).

## React/Next.js overlay on this lifecycle

- `@frnknstn/react`'s `RuntimeProvider` observes `RuntimeLifecycleState` via
  `onLifecycleChange`/polling `runtime.state` and re-renders
  `fallback`/`children`/throws accordingly (see
  [react-integration.md](react-integration.md)).
- `@frnknstn/nextjs` runs one full boot→ready cycle on the server per
  request (via `createServerRuntime`, memoized with `cache()`) and a
  **second**, independent boot→ready cycle in the browser (via
  `createClientRuntimeFromSnapshot`), as detailed in
  [nextjs-integration.md](nextjs-integration.md). Teardown
  (`dispose()`) is not invoked automatically at the end of a Next.js
  request/response cycle in the MVP — Node.js request-scoped Runtime
  instances are short-lived and garbage collected; explicit disposal matters
  for long-lived Node.js services (a documented future use case, see
  [roadmap.md](roadmap.md)) more than for a per-request Next.js Runtime.
