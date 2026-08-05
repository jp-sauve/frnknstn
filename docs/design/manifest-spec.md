# Manifest Spec

The Manifest is the declarative document that drives everything the Runtime
does. This document defines its schema, versioning rule, validation behavior,
and the **canonical example manifest** reused throughout the rest of the design
package (module-spec.md, configuration-system.md, experiment-engine.md,
react-integration.md, nextjs-integration.md, and the demo app in
mvp-implementation-plan.md all reference this exact file).

## Schema (Zod)

```ts
// packages/core/src/manifest/schema.ts
import { z } from 'zod';

const moduleLoaderRefSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('static'), module: z.custom<ModuleDefinition>() }),
  z.object({
    type: z.literal('import'),
    specifier: z.string().min(1),
    export: z.string().min(1).optional(),
  }),
]);

const manifestModuleEnvironmentOverrideSchema = z.object({
  enabled: z.boolean().optional(),
  config: z.record(z.unknown()).optional(),
});

const manifestModuleSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean().optional(),
  loader: moduleLoaderRefSchema,
  config: z.record(z.unknown()).optional(),
  environments: z.record(manifestModuleEnvironmentOverrideSchema).optional(),
});

const experimentVariantSchema = z.object({
  id: z.string().min(1),
  weight: z.number().positive(),
  payload: z.unknown().optional(),
});

const experimentDefinitionSchema = z.object({
  id: z.string().min(1),
  description: z.string().optional(),
  variants: z.array(experimentVariantSchema).min(2),
  bucketBy: z.enum(['userId', 'sessionId']).optional(),
  salt: z.string().optional(),
});

const manifestServiceRefSchema = z.object({
  id: z.string().min(1),
  description: z.string().optional(),
});

export const manifestSchema = z.object({
  manifestVersion: z.literal(1),
  app: z.object({
    id: z.string().min(1),
    version: z.string().min(1),
  }),
  modules: z.array(manifestModuleSchema).min(1),
  services: z.array(manifestServiceRefSchema).optional(),
  experiments: z.array(experimentDefinitionSchema).optional(),
  config: z.record(z.unknown()).optional(),
});

export type Manifest = z.infer<typeof manifestSchema>;
```

This matches `Manifest`, `ManifestModule`, `ManifestModuleEnvironmentOverride`,
and `ManifestServiceRef` in [public-api.md](public-api.md) exactly (Zod's
`z.infer` output is structurally identical to the hand-written interfaces
there; `public-api.md` hand-writes them for readability without a `zod`
import requirement for consumers who only need types).

## Additional validation rules (beyond what Zod's shape check gives you)

`validateManifest()` performs the schema `safeParse()` above, then two extra
structural passes, collecting all issues before throwing a single
`ManifestValidationError`:

1. **Unique module ids.** `modules[].id` must be unique within the manifest.
2. **Experiment id uniqueness & minimum variants.** `experiments[].id` unique;
   `variants.length >= 2` (enforced by Zod's `.min(2)` above, restated here for
   clarity since it's a common mistake).

```ts
// packages/core/src/manifest/validate.ts
export function validateManifest(input: unknown): Manifest {
  const parsed = manifestSchema.safeParse(input);
  if (!parsed.success) {
    throw new ManifestValidationError(parsed.error.issues);
  }
  const manifest = parsed.data;

  const moduleIds = new Set<string>();
  const issues: ZodIssue[] = [];
  for (const m of manifest.modules) {
    if (moduleIds.has(m.id)) {
      issues.push({
        code: 'custom',
        message: `Duplicate module id: "${m.id}"`,
        path: ['modules'],
      });
    }
    moduleIds.add(m.id);
  }

  const experimentIds = new Set<string>();
  for (const e of manifest.experiments ?? []) {
    if (experimentIds.has(e.id)) {
      issues.push({
        code: 'custom',
        message: `Duplicate experiment id: "${e.id}"`,
        path: ['experiments'],
      });
    }
    experimentIds.add(e.id);
  }

  if (issues.length > 0) {
    throw new ManifestValidationError(issues);
  }

  return manifest;
}
```

Note: `MissingDependencyError` and `CyclicDependencyError` are **not** raised by
`validateManifest()` — they require loaded `ModuleDefinition`s (to know each
module's `dependencies`), which only exist after `Runtime.start()` begins
loading modules. `validateManifest()` only validates the Manifest document
itself; see [runtime-design.md](runtime-design.md) for where dependency errors
surface.

## `manifestVersion`

MVP supports exactly `manifestVersion: 1` (a Zod `z.literal(1)`). There is no
migration system yet — a manifest with any other value fails validation with a
`ManifestValidationError`. Future versioned-manifest migration strategy is
documented in [roadmap.md](roadmap.md) (Remote Configuration section) and
[open-questions.md](open-questions.md).

## Environment override resolution

```ts
// packages/core/src/manifest/environment.ts
export function resolveManifestForEnvironment(
  manifest: Manifest,
  environment: string,
): ResolvedManifest {
  const modules = manifest.modules.map((m) => {
    const override = m.environments?.[environment];
    return {
      ...m,
      enabled: override?.enabled ?? m.enabled ?? true,
      config: { ...m.config, ...override?.config },
    };
  });
  return { ...manifest, modules, resolvedEnvironment: environment };
}
```

Merge semantics: `config` is a **shallow** merge (environment override keys
replace base keys one level deep; nested objects are replaced wholesale, not
deep-merged — see [configuration-system.md](configuration-system.md) for why
this is the deliberate MVP behavior).

## Canonical example manifest (`apps/demo-nextjs/manifest.json`)

This exact manifest is used by the demo application and referenced by every
other document that shows a manifest example:

```json
{
  "manifestVersion": 1,
  "app": { "id": "frnknstn-demo", "version": "0.1.0" },
  "modules": [
    {
      "id": "notifications",
      "enabled": true,
      "loader": {
        "type": "import",
        "specifier": "@frnknstn/demo-module-notifications"
      },
      "config": { "position": "bottom-right", "maxVisible": 3 }
    },
    {
      "id": "search",
      "enabled": true,
      "loader": {
        "type": "import",
        "specifier": "@frnknstn/demo-module-search"
      },
      "config": { "placeholder": "Search...", "debounceMs": 250 },
      "environments": {
        "development": { "config": { "debounceMs": 0 } }
      }
    },
    {
      "id": "dashboard",
      "enabled": true,
      "loader": {
        "type": "import",
        "specifier": "@frnknstn/demo-module-dashboard"
      },
      "config": {
        "widgets": ["recent-searches", "notifications-summary"]
      }
    }
  ],
  "experiments": [
    {
      "id": "search-implementation",
      "description": "Compare classic vs instant search implementations",
      "bucketBy": "userId",
      "variants": [
        {
          "id": "classic",
          "weight": 50,
          "payload": { "component": "ClassicSearch" }
        },
        {
          "id": "instant",
          "weight": 50,
          "payload": { "component": "InstantSearch" }
        }
      ]
    }
  ]
}
```

Notes on this example (referenced elsewhere so must not be contradicted):

- `dashboard` depends on `notifications` (see
  [module-spec.md](module-spec.md) for `ModuleDefinition.dependencies:
  ['notifications']`) so the Dependency Resolver orders
  `notifications → search → dashboard` or
  `search → notifications → dashboard` (both valid; `notifications` must
  precede `dashboard`, `search` has no dependencies and no dependents, so its
  position relative to `notifications` is decided by the alphabetical
  tie-break in [runtime-design.md](runtime-design.md) — `notifications` sorts
  before `search` alphabetically, giving the order
  `notifications, search, dashboard`).
- The `search` module's `debounceMs` is overridden to `0` only in the
  `"development"` environment — demonstrating **Environment Override**.
- The `search-implementation` experiment demonstrates **runtime component
  selection**: the `search` module's `setup()` reads
  `ctx.experiments.assign('search-implementation')` and exposes whichever of
  `ClassicSearch`/`InstantSearch` the assignment's `payload.component` names
  (see [module-spec.md](module-spec.md) and
  [experiment-engine.md](experiment-engine.md)).
- Disabling a module (e.g. setting `"enabled": false` on `dashboard`, or adding
  `"environments": { "production": { "enabled": false } }`) requires **no code
  change** — this is the "swapping implementations / enabling features through
  configuration only" requirement from the MVP scope, demonstrated end-to-end
  in Phase 7 of [mvp-implementation-plan.md](mvp-implementation-plan.md).
