# React Integration

`@frnknstn/react` provides idiomatic React bindings over a framework-agnostic
`Runtime` (from `@frnknstn/core`). It never constructs a `Runtime` itself — the
Host Application (or `@frnknstn/nextjs`, for server rendering) creates one and
passes it in.

## `RuntimeProvider`

```tsx
import { RuntimeProvider } from '@frnknstn/react';
import { createRuntime } from '@frnknstn/core';
import manifest from './manifest.json';

const runtime = createRuntime({ manifest, environment: 'production' });

function App() {
  return (
    <RuntimeProvider runtime={runtime} fallback={<AppSkeleton />}>
      <Shell />
    </RuntimeProvider>
  );
}
```

Behavior:

- On mount, if `runtime.state === 'created'`, `RuntimeProvider` calls
  `runtime.start()` exactly once (guarded by a ref, so React 19 Strict Mode's
  double-invocation of effects does not start the runtime twice — `start()` is
  also idempotent per [runtime-design.md](runtime-design.md), so this is
  belt-and-suspenders).
- While `runtime.state` is `'created' | 'resolving' | 'initializing'`, renders
  `fallback` (default `null`) instead of `children`.
- Once `'ready'`, renders `children`, providing `runtime` via React Context.
- If `runtime.state` becomes `'error'`, `RuntimeProvider` throws during render
  so the nearest `RuntimeErrorBoundary` (or any error boundary) can catch it.
- On unmount, `RuntimeProvider` does **not** call `runtime.dispose()`
  automatically — lifecycle ownership stays with whoever called
  `createRuntime()`, since in Next.js the Runtime instance's lifetime is tied
  to a request/server lifecycle, not a component's mount lifecycle (see
  [nextjs-integration.md](nextjs-integration.md)).

## Hooks

```ts
export function useRuntime(): Runtime;
export function useRuntimeContext(): RuntimeContext;
export function useService<T>(token: ServiceToken<T>): T;
export function useModule<T = unknown>(moduleId: string): ModuleInstance<T> | undefined;
export function useModuleConfig<T>(moduleId: string): T;
export function useExperiment(experimentId: string): ExperimentAssignment;
export function useExperimentVariant<T = unknown>(
  experimentId: string,
): { variantId: string; payload: T };
```

All hooks read from the same React Context set up by `RuntimeProvider` and
throw a descriptive `Error` (`"useRuntime() must be used within a
RuntimeProvider"`) if called outside one — not a `FrnknstnError` subclass,
since this is a React usage error, not a runtime composition error.

```tsx
function DashboardWidgetList() {
  const { widgets } = useModuleConfig<{ widgets: string[] }>('dashboard');
  return (
    <ul>
      {widgets.map((w) => (
        <li key={w}>
          <ModuleComponent moduleId="dashboard" name={`${w}Widget`} />
        </li>
      ))}
    </ul>
  );
}
```

```tsx
function SearchSwitcher() {
  const { variantId, payload } = useExperimentVariant<{ component: string }>(
    'search-implementation',
  );
  const Implementation = payload.component === 'instant' ? InstantSearch : ClassicSearch;
  return <Implementation />;
}
```

`useService`:

```tsx
function ToastHost() {
  const notifications = useService(notificationServiceToken);
  useEffect(() => notifications.subscribe(showToast), [notifications]);
  return null;
}
```

## Error boundaries

```tsx
export class RuntimeErrorBoundary extends React.Component<RuntimeErrorBoundaryProps> {}
```

```tsx
<RuntimeErrorBoundary fallback={(error, reset) => (
  <ErrorPanel error={error} onRetry={reset} />
)}>
  <RuntimeProvider runtime={runtime}>
    <Shell />
  </RuntimeProvider>
</RuntimeErrorBoundary>
```

`RuntimeErrorBoundary` catches both React render errors bubbling from
`RuntimeProvider` (Runtime reached `'error'` state — e.g. a
`ModuleInitializationError` or `ConfigValidationError` thrown during
`start()`) and errors thrown by hooks (e.g. `ServiceNotFoundError` from
`useService()`). `reset()` clears the boundary's caught-error state, allowing
a retry render (it does **not** re-run `runtime.start()` — the Host
Application is responsible for deciding whether a fresh `Runtime` should be
created on retry).

## Lazy loading & Suspense

```ts
export function createLazyModuleComponent<P extends object>(
  loader: () => Promise<{ default: React.ComponentType<P> }>,
): React.ComponentType<P>;
```

Used by module authors who want a component only fetched when actually
rendered (code-splitting per module), and by `ModuleComponent` internally:

```ts
export function ModuleComponent(props: ModuleComponentProps): React.JSX.Element;
```

```tsx
<Suspense fallback={<Spinner />}>
  <ModuleComponent moduleId="notifications" name="Toast" />
</Suspense>
```

`ModuleComponent` looks up `useModule(moduleId)?.exports?.components?.[name]`;
if the module isn't `'ready'` yet or the named component doesn't exist, it
throws (a plain `Error`, caught by `RuntimeErrorBoundary` or a `Suspense`
boundary if the underlying component itself suspends via
`createLazyModuleComponent`). This is how the demo app renders module UI
generically (`apps/demo-nextjs/app/dashboard/page.tsx` renders
`<ModuleComponent moduleId="dashboard" name="DashboardPage" />` rather than
statically importing `DashboardPage` — preserving the "swap/enable modules
without rebuilding the Host Application" property end-to-end into the UI
layer).

## React version & rendering model notes

- Built and tested against **React 19** (see
  [folder-structure.md](folder-structure.md) for exact peer dependency
  ranges). `RuntimeProvider`/hooks work identically in Client Components; see
  [nextjs-integration.md](nextjs-integration.md) for how they interact with
  Server Components (they don't directly — `RuntimeProvider` is always a
  Client Component, `"use client"`).
- No use of legacy Context `contextTypes` or class-component-only APIs;
  `RuntimeErrorBoundary` is a class component only because React 19 still
  requires class components for `componentDidCatch`/`getDerivedStateFromError`
  (there is no Hook-based error boundary API).
