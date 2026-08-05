export const CORE_VERSION = '0.0.1';

export {
  ConfigValidationError,
  CyclicDependencyError,
  FrnknstnError,
  ManifestValidationError,
  MissingDependencyError,
  ModuleInitializationError,
  ServiceNotFoundError,
} from './errors.js';
export { createServiceToken } from './services/token.js';
export type { ServiceToken } from './services/token.js';
export type {
  ComponentRef,
  ModuleDefinition,
  ModuleExports,
  ModuleInstance,
  ModuleLifecycleState,
  ModuleSetupContext,
  ModuleRoute,
} from './modules/definition.js';
export { resolveModuleOrder } from './resolver/dependency-order.js';
export type { RuntimeContext } from './context.js';
export type { RuntimeLifecycleState } from './lifecycle.js';
export { createConsoleLogger } from './logger.js';
export type { Logger } from './logger.js';
export { createRuntime } from './runtime.js';
export type { Runtime, RuntimeOptions } from './runtime.js';
