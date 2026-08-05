import { ServiceNotFoundError } from '../errors.js';
import type { RuntimeContext } from '../context.js';
import type { ServiceToken } from './token.js';

export interface ServiceRegistration<T> {
  token: ServiceToken<T>;
  factory: (ctx: RuntimeContext) => T | Promise<T>;
  singleton?: boolean;
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'then' in value &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

export class ServiceRegistry {
  private readonly registrations = new Map<string, ServiceRegistration<unknown>>();
  private readonly singletonCache = new Map<string, unknown>();

  constructor(private readonly context: RuntimeContext) {}

  register<T>(registration: ServiceRegistration<T>): void {
    this.registrations.set(
      registration.token.id,
      registration as ServiceRegistration<unknown>,
    );
    this.singletonCache.delete(registration.token.id);
  }

  get<T>(token: ServiceToken<T>): T {
    const registration = this.registrations.get(token.id);
    if (!registration) {
      throw new ServiceNotFoundError(token.id);
    }

    if (registration.singleton === false) {
      return registration.factory(this.context) as T;
    }

    if (this.singletonCache.has(token.id)) {
      return this.singletonCache.get(token.id) as T;
    }

    const value = registration.factory(this.context);
    if (isPromiseLike(value)) {
      const inFlight = Promise.resolve(value)
        .then((resolved) => {
          this.singletonCache.set(token.id, resolved);
          return resolved;
        })
        .catch((error) => {
          this.singletonCache.delete(token.id);
          throw error;
        });

      this.singletonCache.set(token.id, inFlight);
      return inFlight as T;
    }

    this.singletonCache.set(token.id, value);
    return value as T;
  }

  tryGet<T>(token: ServiceToken<T>): T | undefined {
    if (!this.registrations.has(token.id)) {
      return undefined;
    }

    return this.get(token);
  }

  async dispose(): Promise<void> {
    this.registrations.clear();
    this.singletonCache.clear();
  }
}
