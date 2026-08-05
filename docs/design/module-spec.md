# Module Spec

## The `ModuleDefinition` interface

Restated from [public-api.md](public-api.md) (authoritative):

```ts
export interface ModuleDefinition<TConfig = unknown> {
  id: string;
  version: string;
  dependencies?: string[];
  configSchema?: ZodType<TConfig>;
  services?: ServiceRegistration<unknown>[];
  setup?: (
    ctx: ModuleSetupContext<TConfig>,
  ) => Promise<ModuleExports | void> | ModuleExports | void;
  dispose?: (ctx: ModuleSetupContext<TConfig>) => Promise<void> | void;
}
```

- **`id`**: stable, unique string used in the Manifest's `modules[].id`, in
  `dependencies`, and in `Runtime.getModule(id)` / `useModule(id)`. Convention:
  lowercase kebab-case (`"search"`, `"dashboard"`, `"notifications"`).
- **`version`**: a semver string. MVP does not perform version *constraint*
  checking between dependents (e.g. "search requires notifications ^2.0.0") —
  it is informational/diagnostic only in the MVP. Version-constraint-aware
  resolution is future work (see [roadmap.md](roadmap.md), Advanced Dependency
  Resolution).
- **`dependencies`**: other module `id`s that must reach `'ready'` before this
  module's `setup()` runs. See [runtime-design.md](runtime-design.md) for the
  resolution algorithm.
- **`configSchema`**: a Zod schema describing this module's config shape,
  including any `.default(...)` values. See
  [configuration-system.md](configuration-system.md).
- **`services`**: `ServiceRegistration`s this module contributes to the shared
  `ServiceRegistry` at setup time, resolvable by any other module (including
  ones that don't declare a `dependencies` entry on this module — declaring a
  dependency is about *initialization order*, resolving a service is about
  *DI*; a module can consume a service from another module without listing
  it as a dependency only if it does not need that module to be initialized
  first, which is rare — the convention is: **if you consume module X's
  service, declare X in `dependencies`.**).
- **`setup`**: called once, in dependency order, with a `ModuleSetupContext`.
  May return `ModuleExports` (routes/components/arbitrary values) or `void`.
  May be `async`.
- **`dispose`**: called once during `Runtime.dispose()`, in reverse init
  order. Optional — Modules with no cleanup work (timers, subscriptions,
  connections) may omit it.

## Capability declarations (explicitly out of MVP scope)

The MVP module system does **not** include abstract "capability" tokens
(`requires`/`provides` matching by contract rather than by concrete module
id) — only the concrete `dependencies: string[]` mechanism described above and
in [runtime-design.md](runtime-design.md). This is a deliberate scope cut; see
[roadmap.md](roadmap.md) (Advanced Dependency Resolution) and
[nongoals.md](nongoals.md) for the rationale.

## Demo module walkthroughs

These three modules are the canonical MVP demonstration
(`packages/modules/{search,dashboard,notifications}`, npm names
`@frnknstn/demo-module-{search,dashboard,notifications}`), composed by the
manifest in [manifest-spec.md](manifest-spec.md).

### Notifications module

Provides a `notificationService` used by other modules, and exports a
`NotificationProvider` React component and a `Toast` component.

```ts
// packages/modules/notifications/src/module.ts
import { createServiceToken, type ModuleDefinition } from '@frnknstn/core';
import { z } from 'zod';
import { NotificationProvider } from './NotificationProvider.js';
import { Toast } from './Toast.js';
import { createNotificationService, type NotificationService } from './service.js';

export const notificationServiceToken =
  createServiceToken<NotificationService>('notifications.service');

const notificationsConfigSchema = z.object({
  position: z
    .enum(['top-right', 'top-left', 'bottom-right', 'bottom-left'])
    .default('bottom-right'),
  maxVisible: z.number().int().positive().default(3),
});

export const notificationsModule: ModuleDefinition<
  z.infer<typeof notificationsConfigSchema>
> = {
  id: 'notifications',
  version: '0.1.0',
  configSchema: notificationsConfigSchema,
  services: [
    {
      token: notificationServiceToken,
      factory: (ctx) => createNotificationService(ctx.getConfig('notifications')),
    },
  ],
  setup: (ctx) => ({
    components: {
      NotificationProvider,
      Toast,
    },
  }),
};
```

### Search module

Depends on nothing, but demonstrates **runtime component selection** driven by
the `search-implementation` experiment.

```ts
// packages/modules/search/src/module.ts
import type { ModuleDefinition } from '@frnknstn/core';
import { z } from 'zod';
import { SearchPage } from './SearchPage.js';
import { ClassicSearch } from './ClassicSearch.js';
import { InstantSearch } from './InstantSearch.js';

const searchConfigSchema = z.object({
  placeholder: z.string().default('Search...'),
  debounceMs: z.number().int().nonnegative().default(250),
});

export const searchModule: ModuleDefinition<z.infer<typeof searchConfigSchema>> = {
  id: 'search',
  version: '0.1.0',
  configSchema: searchConfigSchema,
  setup: (ctx) => {
    const assignment = ctx.experiments.assign('search-implementation');
    const implementation =
      (assignment.payload as { component?: string })?.component === 'instant'
        ? InstantSearch
        : assignment.payload && (assignment.payload as { component?: string }).component === 'classic'
          ? ClassicSearch
          : ClassicSearch;
    return {
      routes: [{ path: '/search', handler: SearchPage }],
      components: { SearchPage, SearchImplementation: implementation },
    };
  },
};
```

> In `apps/demo-nextjs`, the actual selection between `ClassicSearch` and
> `InstantSearch` is rendered client-side via `useExperimentVariant()` (see
> [react-integration.md](react-integration.md)) rather than baked into
> server-side `setup()` output, so that per-request/per-user variant
> assignment (not per-server-process assignment) is honored. The `setup()`
> logic above shows that a module *can* resolve an assignment during setup for
> exports that are the same across all subjects (e.g. picking a route
> handler); the demo's actual variant-driven UI swap happens in the React
> layer, as documented in [react-integration.md](react-integration.md).

### Dashboard module

Depends on `notifications` (declares it in `dependencies`) and consumes
`notificationServiceToken`.

```ts
// packages/modules/dashboard/src/module.ts
import type { ModuleDefinition } from '@frnknstn/core';
import { z } from 'zod';
import { DashboardPage } from './DashboardPage.js';
import { notificationServiceToken } from '@frnknstn/demo-module-notifications';

const dashboardConfigSchema = z.object({
  widgets: z.array(z.enum(['recent-searches', 'notifications-summary'])).default([]),
});

export const dashboardModule: ModuleDefinition<
  z.infer<typeof dashboardConfigSchema>
> = {
  id: 'dashboard',
  version: '0.1.0',
  dependencies: ['notifications'],
  configSchema: dashboardConfigSchema,
  setup: (ctx) => {
    const notifications = ctx.getService(notificationServiceToken);
    notifications.notify({ message: 'Dashboard module loaded', level: 'info' });
    return {
      routes: [{ path: '/dashboard', handler: DashboardPage }],
      components: { DashboardPage },
    };
  },
};
```

This demonstrates: dependency resolution (dashboard waits for notifications),
service consumption via DI (`ctx.getService(notificationServiceToken)`), and
configuration-driven composition (`widgets` array decides which
`widgets/*Widget.tsx` components `DashboardPage` renders).

## Module authoring checklist

1. Define a Zod `configSchema` with `.default()` for every optional field.
2. Export a `ModuleDefinition` as a named export from the package's `index.ts`
   (convention: `export const <id>Module: ModuleDefinition<...> = ...`).
3. If the module registers services other modules should consume, export the
   `ServiceToken` alongside the module definition (see
   `notificationServiceToken` above) so consuming modules can import *only the
   token*, not any implementation detail.
4. Declare every module `id` you call `ctx.getService()` for (that isn't your
   own) in `dependencies`.
5. Add the module to a Manifest's `modules[]` with a `loader` ref pointing at
   its package specifier.
