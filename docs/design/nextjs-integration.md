# Next.js Integration

`@frnknstn/nextjs` bridges a server-initialized `Runtime` (App Router, Server
Components) to the client-side `@frnknstn/react` `RuntimeProvider`, keeping
module state and experiment assignments consistent across the server/client
boundary.

## Server-side initialization

```ts
// apps/demo-nextjs/app/runtime.ts (server-only module)
import { createServerRuntime, loadManifest } from '@frnknstn/nextjs';
import { cache } from 'react';
import path from 'node:path';

const getServerRuntime = cache(async () => {
  const manifest = await loadManifest(path.join(process.cwd(), 'manifest.json'));
  return createServerRuntime({
    manifest,
    environment: process.env.NODE_ENV ?? 'production',
  });
});

export { getServerRuntime };
```

`cache()` (from `react`) ensures the Runtime is created and `start()`-ed at
most once per server request/render pass, and every Server Component in that
render tree that calls `getServerRuntime()` receives the same instance —
this is what `getRuntime()` in [public-api.md](public-api.md) documents
("must be called after `createServerRuntime()` has been invoked earlier in
the same request's render"): in practice, the demo app wraps
`createServerRuntime` in its own `cache()`-memoized accessor exactly as shown
above, rather than relying on module-level singletons (which are unsafe
across concurrent requests in a long-lived Node.js server process).

## Root layout wiring

```tsx
// apps/demo-nextjs/app/layout.tsx
import { RuntimeProviderServer } from '@frnknstn/nextjs';
import { getServerRuntime } from './runtime';

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const runtime = await getServerRuntime();
  return (
    <html lang="en">
      <body>
        <RuntimeProviderServer runtime={runtime}>{children}</RuntimeProviderServer>
      </body>
    </html>
  );
}
```

`RuntimeProviderServer` (a Server Component) calls
`serializeRuntimeSnapshot(runtime)` and renders `@frnknstn/react`'s
`RuntimeProvider` (a Client Component, `"use client"`) around `children`,
passing the snapshot as a prop so the client can hydrate consistently:

```tsx
// packages/nextjs/src/runtime-provider-server.tsx
import { RuntimeProvider } from '@frnknstn/react';
import { serializeRuntimeSnapshot } from './snapshot.js';
import { ClientRuntimeBoundary } from './client-runtime-boundary.js'; // "use client"

export async function RuntimeProviderServer({
  runtime,
  children,
}: {
  runtime: Runtime;
  children: React.ReactNode;
}) {
  const snapshot = serializeRuntimeSnapshot(runtime);
  return <ClientRuntimeBoundary snapshot={snapshot}>{children}</ClientRuntimeBoundary>;
}
```

```tsx
// packages/nextjs/src/client-runtime-boundary.tsx
'use client';
import { useMemo } from 'react';
import { RuntimeProvider } from '@frnknstn/react';
import { createClientRuntimeFromSnapshot } from './snapshot.js';
import type { RuntimeSnapshot } from '@frnknstn/core';

export function ClientRuntimeBoundary({
  snapshot,
  children,
}: {
  snapshot: RuntimeSnapshot;
  children: React.ReactNode;
}) {
  const runtime = useMemo(() => createClientRuntimeFromSnapshot(snapshot), [snapshot]);
  return <RuntimeProvider runtime={runtime}>{children}</RuntimeProvider>;
}
```

(`ClientRuntimeBoundary` is an internal implementation detail of
`@frnknstn/nextjs`, not part of the public API surface in
[public-api.md](public-api.md) — `RuntimeProviderServer` is the only public
entry point Host Applications use.)

## Snapshot & hydration

```ts
export interface RuntimeSnapshot {
  environment: string;
  manifest: Manifest;
  moduleStates: Record<string, ModuleLifecycleState>;
  experimentAssignments: ExperimentAssignment[];
}
export function serializeRuntimeSnapshot(runtime: Runtime): RuntimeSnapshot;
export function createClientRuntimeFromSnapshot(
  snapshot: RuntimeSnapshot,
  options?: Partial<RuntimeOptions>,
): Runtime;
```

`createClientRuntimeFromSnapshot`:

1. Calls `createRuntime({ manifest: snapshot.manifest, environment:
   snapshot.environment, ...options })` — building a **new** client-side
   `Runtime` (Modules' `setup()` genuinely re-runs in the browser; frnknstn
   does not serialize live module instances, only the Manifest + resulting
   state, since Modules may hold non-serializable resources like DOM
   listeners or timers).
2. Before calling `.start()`, seeds the new Runtime's experiment resolver with
   `overrides` derived from `snapshot.experimentAssignments` (one override per
   experiment id, set to the server-assigned `variantId`) — this guarantees
   the client's `assign()` calls return the **same** variant the server
   rendered, even if `getSubjectId()` behaves slightly differently
   client-side (e.g. cookie not yet parsed) — avoiding hydration mismatches.
3. Calls `.start()` and returns the Runtime for `RuntimeProvider` to consume.

`moduleStates` in the snapshot is informational (useful for debugging/DevTools
in the future, see [roadmap.md](roadmap.md) Observability) — the MVP client
Runtime does not skip `setup()` for modules the server reports as `'ready'`;
every module's `setup()` runs once per Runtime instance (server and client are
separate Runtime instances by design, per point 1 above).

## Server Components vs. Client Components

- `RuntimeProviderServer` and any Server Component that calls
  `getServerRuntime()`/reads `RuntimeContext` directly (e.g. to decide what to
  render) run entirely server-side and never ship `@frnknstn/core`'s runtime
  object itself to the client — only the `RuntimeSnapshot` (plain,
  JSON-serializable data) crosses the RSC boundary.
- `RuntimeProvider`, all hooks (`useRuntime`, `useService`, etc.),
  `RuntimeErrorBoundary`, and `ModuleComponent` are Client Components
  (`"use client"` in `@frnknstn/react`) — they run in the browser against the
  client-side Runtime built from the snapshot.
- A Module's `setup()` must be safe to run in **both** environments (it runs
  once on the server, once in the browser). Modules that need
  server-only/browser-only logic should branch on `typeof window ===
  'undefined'` inside `setup()`/component bodies — frnknstn does not provide a
  separate server-module/client-module type distinction in the MVP (see
  [open-questions.md](open-questions.md)).

## Dynamic imports & lazy loading

`ManifestModule.loader` of `{ type: 'import', specifier }` (see
[manifest-spec.md](manifest-spec.md)) resolves via `import(specifier)` inside
`DynamicImportModuleLoader` (see [runtime-design.md](runtime-design.md)),
which Next.js's bundler (Turbopack/webpack) code-splits automatically for
`specifier`s under `apps/demo-nextjs`'s dependency graph — no additional
Next.js-specific dynamic-import wrapper is required for **module-level**
lazy loading. **Component-level** lazy loading within an already-loaded module
uses `createLazyModuleComponent()` from `@frnknstn/react` (see
[react-integration.md](react-integration.md)), which is just `React.lazy`
under the hood and works identically under Next.js's App Router.

## Middleware integration

Explicitly **future work** (the MVP scope document lists "Middleware
integration (future)" verbatim). No Next.js Middleware (`middleware.ts`)
integration exists in the MVP; a Runtime is not initialized inside
Middleware. See [roadmap.md](roadmap.md).
