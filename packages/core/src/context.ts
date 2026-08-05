import type { Logger } from './logger.js';
import type { ModuleInstance } from './modules/definition.js';
import type { ServiceRegistry } from './services/registry.js';
import type { ServiceToken } from './services/token.js';

export type ExperimentResolver = unknown;

export interface RuntimeContext {
  readonly environment: string;
  readonly manifest: unknown;
  getConfig<T>(moduleId: string): T;
  getService<T>(token: ServiceToken<T>): T;
  tryGetService<T>(token: ServiceToken<T>): T | undefined;
  getModule<T = unknown>(moduleId: string): ModuleInstance<T> | undefined;
  readonly experiments: ExperimentResolver;
  readonly logger: Logger;
}

export function createRuntimeContext(deps: {
  manifest: unknown;
  environment: string;
  services: ServiceRegistry;
  modules: { get<T = unknown>(moduleId: string): ModuleInstance<T> | undefined };
  logger: Logger;
  configs: Map<string, unknown>;
}): RuntimeContext {
  return {
    manifest: deps.manifest,
    environment: deps.environment,
    // TODO(4.4): wire real ExperimentResolver from @frnknstn/experiments.
    experiments: undefined as unknown as ExperimentResolver,
    logger: deps.logger,
    getConfig: <T>(moduleId: string) => deps.configs.get(moduleId) as T,
    getService: <T>(token: ServiceToken<T>) => deps.services.get(token),
    tryGetService: <T>(token: ServiceToken<T>) => deps.services.tryGet(token),
    getModule: <T = unknown>(moduleId: string) => deps.modules.get<T>(moduleId),
  };
}
