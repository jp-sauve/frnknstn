import { createRuntimeContext, type RuntimeContext } from './context.js';
import { FrnknstnError, ModuleInitializationError } from './errors.js';
import type { RuntimeLifecycleState } from './lifecycle.js';
import { createConsoleLogger, type Logger } from './logger.js';
import type {
  ModuleDefinition,
  ModuleInstance,
  ModuleSetupContext,
} from './modules/definition.js';
import { ModuleRegistry } from './modules/registry.js';
import { resolveModuleOrder } from './resolver/dependency-order.js';
import { ServiceRegistry, type ServiceRegistration } from './services/registry.js';
import type { ServiceToken } from './services/token.js';

export interface RuntimeOptions {
  modules: ModuleDefinition[];
  environment?: string;
  services?: ServiceRegistration<unknown>[];
  logger?: Logger;
  onLifecycleChange?: (state: RuntimeLifecycleState) => void;
}

export interface Runtime {
  readonly state: RuntimeLifecycleState;
  readonly environment: string;
  start(): Promise<void>;
  dispose(): Promise<void>;
  getContext(): RuntimeContext;
  getModule<T = unknown>(moduleId: string): ModuleInstance<T> | undefined;
  getService<T>(token: ServiceToken<T>): T;
  tryGetService<T>(token: ServiceToken<T>): T | undefined;
}

class RuntimeImpl implements Runtime {
  private lifecycleState: RuntimeLifecycleState = 'created';
  private readonly environmentName: string;
  private readonly logger: Logger;
  private readonly configs = new Map<string, unknown>();
  private readonly definitions = new Map<string, ModuleDefinition>();
  private readonly modules = new ModuleRegistry();
  private readonly initializedModuleIds: string[] = [];
  private readonly context: RuntimeContext;
  private readonly services: ServiceRegistry;

  constructor(private readonly options: RuntimeOptions) {
    this.environmentName = options.environment ?? process.env.NODE_ENV ?? 'production';
    this.logger = options.logger ?? createConsoleLogger('frnknstn');

    // `services` is filled in immediately below, once the ServiceRegistry exists.
    // createRuntimeContext() only closes over this object (not its individual
    // properties), so mutating `contextDeps.services` afterwards keeps the
    // single RuntimeContext instance in sync with the real registry.
    const contextDeps = {
      manifest: undefined,
      environment: this.environmentName,
      services: undefined as unknown as ServiceRegistry,
      modules: this.modules,
      logger: this.logger,
      configs: this.configs,
    };

    this.context = createRuntimeContext(contextDeps);
    this.services = new ServiceRegistry(this.context);
    contextDeps.services = this.services;

    for (const definition of options.modules) {
      this.definitions.set(definition.id, definition);
      this.modules.register(definition);
    }

    for (const service of options.services ?? []) {
      this.services.register(service);
    }
  }

  get state(): RuntimeLifecycleState {
    return this.lifecycleState;
  }

  get environment(): string {
    return this.environmentName;
  }

  async start(): Promise<void> {
    if (this.lifecycleState === 'ready') {
      return;
    }

    if (this.lifecycleState !== 'created') {
      throw new FrnknstnError(
        `Runtime cannot start from state "${this.lifecycleState}".`,
        'RUNTIME_INVALID_STATE',
      );
    }

    this.setState('resolving');

    const order = resolveModuleOrder(
      [...this.definitions.values()].map((definition) => ({
        id: definition.id,
        dependencies: definition.dependencies ?? [],
      })),
    );

    this.setState('initializing');

    for (const moduleId of order) {
      const definition = this.definitions.get(moduleId);
      if (!definition) {
        continue;
      }

      const moduleConfig = {};
      this.configs.set(moduleId, moduleConfig);

      for (const registration of definition.services ?? []) {
        this.services.register(registration);
      }

      this.modules.setState(moduleId, 'initializing');

      const moduleContext = this.createModuleContext(moduleId, moduleConfig);

      try {
        const moduleExports = (await definition.setup?.(moduleContext)) ?? undefined;
        this.modules.setExports(moduleId, moduleExports);
        this.modules.setState(moduleId, 'ready');
        this.initializedModuleIds.push(moduleId);
      } catch (error) {
        this.modules.setState(moduleId, 'error');
        this.setState('error');
        throw new ModuleInitializationError(moduleId, error);
      }
    }

    this.setState('ready');
  }

  async dispose(): Promise<void> {
    if (this.lifecycleState === 'disposed' || this.lifecycleState === 'disposing') {
      return;
    }

    this.setState('disposing');

    for (const moduleId of [...this.initializedModuleIds].reverse()) {
      const definition = this.definitions.get(moduleId);
      if (!definition?.dispose) {
        this.modules.setState(moduleId, 'disposed');
        continue;
      }

      const moduleContext = this.createModuleContext(
        moduleId,
        this.configs.get(moduleId),
      );

      try {
        await definition.dispose(moduleContext);
      } catch (error) {
        this.logger.error('Module dispose failed.', {
          moduleId,
          error,
        });
      }

      this.modules.setState(moduleId, 'disposed');
    }

    await this.services.dispose();
    this.setState('disposed');
  }

  getContext(): RuntimeContext {
    return this.context;
  }

  getModule<T = unknown>(moduleId: string): ModuleInstance<T> | undefined {
    return this.modules.get(moduleId);
  }

  getService<T>(token: ServiceToken<T>): T {
    return this.services.get(token);
  }

  tryGetService<T>(token: ServiceToken<T>): T | undefined {
    return this.services.tryGet(token);
  }

  private createModuleContext(moduleId: string, config: unknown): ModuleSetupContext {
    return {
      ...this.context,
      moduleId,
      config,
      registerService: <T>(registration: ServiceRegistration<T>) => {
        this.services.register(registration);
      },
    };
  }

  private setState(state: RuntimeLifecycleState): void {
    this.lifecycleState = state;
    this.options.onLifecycleChange?.(state);
  }
}

export function createRuntime(options: RuntimeOptions): Runtime {
  return new RuntimeImpl(options);
}
