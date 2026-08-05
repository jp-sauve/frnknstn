import type {
  ModuleDefinition,
  ModuleExports,
  ModuleInstance,
  ModuleLifecycleState,
} from './definition.js';

export class ModuleRegistry {
  private readonly instances = new Map<string, ModuleInstance>();

  register(definition: ModuleDefinition): void {
    this.instances.set(definition.id, {
      id: definition.id,
      version: definition.version,
      state: 'pending',
      exports: undefined,
    });
  }

  setState(moduleId: string, state: ModuleLifecycleState): void {
    const current = this.instances.get(moduleId);
    if (!current) {
      return;
    }

    this.instances.set(moduleId, {
      ...current,
      state,
    });
  }

  setExports(moduleId: string, moduleExports: ModuleExports | undefined): void {
    const current = this.instances.get(moduleId);
    if (!current) {
      return;
    }

    this.instances.set(moduleId, {
      ...current,
      exports: moduleExports,
    });
  }

  get<T = unknown>(moduleId: string): ModuleInstance<T> | undefined {
    return this.instances.get(moduleId) as ModuleInstance<T> | undefined;
  }

  all(): ModuleInstance[] {
    return [...this.instances.values()];
  }
}
