import type { ZodType } from 'zod';
import type { RuntimeContext } from '../context.js';
import type { ServiceRegistration } from '../services/registry.js';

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

export interface ModuleSetupContext<TConfig = unknown> extends RuntimeContext {
  readonly moduleId: string;
  readonly config: TConfig;
  registerService<T>(registration: ServiceRegistration<T>): void;
}

export interface ModuleExports {
  routes?: ModuleRoute[];
  components?: Record<string, ComponentRef>;
  [key: string]: unknown;
}

export interface ModuleRoute {
  path: string;
  handler: unknown;
}

export type ComponentRef = unknown;

export interface ModuleInstance<T = unknown> {
  readonly id: string;
  readonly version: string;
  readonly state: ModuleLifecycleState;
  readonly exports: T | undefined;
}

export type ModuleLifecycleState =
  | 'pending'
  | 'initializing'
  | 'ready'
  | 'error'
  | 'disposed';
