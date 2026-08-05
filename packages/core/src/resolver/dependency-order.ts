import { CyclicDependencyError, MissingDependencyError } from '../errors.js';

export function resolveModuleOrder(
  modules: Array<{ id: string; dependencies: string[] }>,
): string[] {
  const byId = new Map(modules.map((module) => [module.id, module]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const module of modules) {
    inDegree.set(module.id, 0);
    dependents.set(module.id, []);
  }

  for (const module of modules) {
    for (const dependencyId of module.dependencies) {
      if (!byId.has(dependencyId)) {
        throw new MissingDependencyError(module.id, dependencyId);
      }

      inDegree.set(module.id, (inDegree.get(module.id) ?? 0) + 1);
      dependents.get(dependencyId)?.push(module.id);
    }
  }

  const queue = modules
    .filter((module) => inDegree.get(module.id) === 0)
    .map((module) => module.id)
    .sort();

  const order: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift();
    if (!id) {
      break;
    }

    order.push(id);

    // Modules that become ready as a direct result of processing `id` are
    // batched and sorted among themselves (deterministic alphabetical
    // tie-break), then appended after whatever is still queued from earlier
    // waves — a later-freed module must never cut in front of a module that
    // was already ready, or the demo graph in manifest-spec.md would resolve
    // out of order.
    const newlyReady: string[] = [];

    for (const dependentId of dependents.get(id) ?? []) {
      const nextInDegree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, nextInDegree);

      if (nextInDegree === 0) {
        newlyReady.push(dependentId);
      }
    }

    newlyReady.sort();
    queue.push(...newlyReady);
  }

  if (order.length !== modules.length) {
    const remaining = modules
      .map((module) => module.id)
      .filter((id) => !order.includes(id));

    throw new CyclicDependencyError(remaining);
  }

  return order;
}
