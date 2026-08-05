# Experiment Engine

The `@frnknstn/experiments` package implements deterministic, weighted variant
assignment. frnknstn assigns and resolves variants only — it assumes an
external analytics provider (e.g. Adobe Analytics) records exposure and
outcome events. See [nongoals.md](nongoals.md) for the explicit scope boundary.

## Types (restated from [public-api.md](public-api.md))

```ts
export interface ExperimentDefinition {
  id: string;
  description?: string;
  variants: ExperimentVariant[];
  bucketBy?: 'userId' | 'sessionId'; // default 'userId'
  salt?: string; // default: experiment id
}

export interface ExperimentVariant {
  id: string;
  weight: number;
  payload?: unknown;
}

export interface ExperimentAssignment {
  experimentId: string;
  variantId: string;
  payload: unknown;
  reason: 'hash' | 'override' | 'fallback';
}
```

## Deterministic hashing algorithm

Assignment must be a **pure function** of `(subjectId, salt, variants)` — same
inputs always produce the same variant, with no external state, so assignment
is reproducible across server and client (critical for Next.js SSR/CSR
consistency, see [nextjs-integration.md](nextjs-integration.md)) and unit
testable without mocking randomness.

```ts
// packages/experiments/src/hash.ts

/** 32-bit FNV-1a hash. */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
}

export function hashSubjectToVariant(
  subjectId: string,
  salt: string,
  variants: ExperimentVariant[],
): ExperimentVariant {
  if (variants.length === 0) {
    throw new Error('hashSubjectToVariant requires at least one variant');
  }
  const hash = fnv1a(`${salt}:${subjectId}`);
  const point = hash / 0xffffffff; // normalize to [0, 1]

  const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);
  let cumulative = 0;
  for (const variant of variants) {
    cumulative += variant.weight / totalWeight;
    if (point <= cumulative) {
      return variant;
    }
  }
  return variants[variants.length - 1]; // floating point safety net
}
```

Why FNV-1a: non-cryptographic, extremely fast, zero dependencies, well
distributed for short string keys, and trivial to reimplement identically in
any other language/runtime if frnknstn's assignment logic is ever needed
outside JS (e.g. server-side analytics reconciliation) — a documented,
reproducible algorithm matters more here than cryptographic strength, since
this is not a security boundary.

## Weighting

Weights are relative, not required to sum to 100 or 1 — `{classic: 50,
instant: 50}` and `{classic: 1, instant: 1}` are equivalent. The resolver
normalizes by `totalWeight` internally (see `hashSubjectToVariant` above).

## Experiment Resolver

```ts
// packages/experiments/src/resolver.ts
export function createExperimentResolver(
  options: ExperimentResolverOptions,
): ExperimentResolver {
  const overrides = new Map(Object.entries(options.overrides ?? {}));
  const byId = new Map(options.experiments.map((e) => [e.id, e]));

  function assign(experimentId: string, subjectId?: string): ExperimentAssignment {
    const definition = byId.get(experimentId);
    if (!definition) {
      throw new Error(`Unknown experiment: "${experimentId}"`);
    }

    const overrideVariantId = overrides.get(experimentId);
    if (overrideVariantId) {
      const variant = definition.variants.find((v) => v.id === overrideVariantId);
      if (variant) {
        return {
          experimentId,
          variantId: variant.id,
          payload: variant.payload,
          reason: 'override',
        };
      }
    }

    const resolvedSubjectId = subjectId ?? options.getSubjectId();
    if (!resolvedSubjectId) {
      const [fallback] = definition.variants;
      return {
        experimentId,
        variantId: fallback.id,
        payload: fallback.payload,
        reason: 'fallback',
      };
    }

    const salt = definition.salt ?? definition.id;
    const variant = hashSubjectToVariant(resolvedSubjectId, salt, definition.variants);
    return { experimentId, variantId: variant.id, payload: variant.payload, reason: 'hash' };
  }

  return {
    assign,
    getAssignments: (subjectId) =>
      options.experiments.map((e) => assign(e.id, subjectId)),
    override: (experimentId, variantId) => overrides.set(experimentId, variantId),
    clearOverride: (experimentId) => overrides.delete(experimentId),
  };
}
```

## `bucketBy`

`bucketBy` documents *intent* (which subject dimension this experiment is
keyed on) for readability and future targeting-rule work (see
[roadmap.md](roadmap.md)); in the MVP, the resolver does not itself fetch a
"userId" vs. "sessionId" value differently — the Host Application's
`getSubjectId()` implementation (passed once, at
`createExperimentResolver()` time) is responsible for returning whichever id
is appropriate. Per-experiment subject resolution (calling a *different*
subject-id source per experiment based on `bucketBy`) is not in MVP scope —
see [open-questions.md](open-questions.md).

## Manual overrides

Overrides are seeded via `ExperimentResolverOptions.overrides` (e.g. parsed
from a `?experiment=search-implementation:instant` query string by the Host
Application) or set at runtime via `resolver.override(experimentId,
variantId)`. `reason: 'override'` in the resulting `ExperimentAssignment`
lets callers (and analytics) distinguish manually-forced assignments from
organic ones.

## Fallback behavior

If no subject id is available yet (e.g. rendering before auth/session
resolves), `assign()` returns the **first declared variant**, tagged
`reason: 'fallback'`, rather than throwing — the demo experience should never
break because a subject id hasn't loaded yet, but callers can detect and
special-case `reason === 'fallback'` (e.g. to avoid recording a real
assignment in analytics for it).

## Wiring into the Runtime

`RuntimeContext.experiments` is an `ExperimentResolver` constructed once by
`createRuntime()` from `manifest.experiments` and a `getSubjectId` function
supplied via a Host-registered service (MVP convention: the Host Application
registers a service under a well-known token, e.g. its own
`currentUserIdService`, and `createRuntime()`'s internal experiment-resolver
construction calls it — the exact wiring is: `RuntimeOptions` does not take a
`getSubjectId` directly; instead the Runtime's internal experiment resolver
setup uses `() => runtimeServices.tryGet(currentUserIdToken)?.()` pattern in
the demo. This indirection is documented here, once, to avoid contradicting
`public-api.md`, which intentionally does not add a `getSubjectId` field to
`RuntimeOptions` — see [open-questions.md](open-questions.md) for why this
wiring detail (exact host-subject-id convention) is left to the demo app
rather than standardized in `@frnknstn/core`'s public types in the MVP).

## Example: resolving the demo's `search-implementation` experiment

Using the canonical manifest from [manifest-spec.md](manifest-spec.md):

```ts
const assignment = ctx.experiments.assign('search-implementation');
// deterministic for a given subjectId; e.g.:
// { experimentId: 'search-implementation', variantId: 'instant',
//   payload: { component: 'instant' }, reason: 'hash' }
```

In React, `useExperimentVariant<{ component: string }>('search-implementation')`
(see [react-integration.md](react-integration.md)) is the idiomatic way for
the `search` module's UI to pick between `ClassicSearch` and `InstantSearch`.
