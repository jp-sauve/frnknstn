import { describe, expect, it, vi } from 'vitest';
import type { RuntimeContext } from '../context.js';
import { ServiceNotFoundError } from '../errors.js';
import { ServiceRegistry } from './registry.js';
import { createServiceToken } from './token.js';

const stubContext = {} as RuntimeContext;

describe('ServiceRegistry', () => {
  it('calls singleton factory exactly once across multiple gets', () => {
    const registry = new ServiceRegistry(stubContext);
    const token = createServiceToken<number>('counter');
    const factory = vi.fn(() => 42);

    registry.register({ token, factory });

    const first = registry.get(token);
    const second = registry.get(token);

    expect(first).toBe(42);
    expect(second).toBe(42);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('calls non-singleton factory on each get', () => {
    const registry = new ServiceRegistry(stubContext);
    const token = createServiceToken<number>('random');
    const factory = vi.fn(() => Math.random());

    registry.register({ token, factory, singleton: false });

    registry.get(token);
    registry.get(token);

    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('returns undefined for tryGet on missing token', () => {
    const registry = new ServiceRegistry(stubContext);
    const token = createServiceToken<string>('missing');

    expect(registry.tryGet(token)).toBeUndefined();
  });

  it('throws ServiceNotFoundError with tokenId for get on missing token', () => {
    const registry = new ServiceRegistry(stubContext);
    const token = createServiceToken<string>('missing-token');

    expect(() => registry.get(token)).toThrowError(ServiceNotFoundError);

    try {
      registry.get(token);
    } catch (error) {
      expect(error).toBeInstanceOf(ServiceNotFoundError);
      expect((error as ServiceNotFoundError).tokenId).toBe('missing-token');
    }
  });

  it('reuses one in-flight async singleton factory invocation', async () => {
    const registry = new ServiceRegistry(stubContext);
    const token = createServiceToken<number>('async-singleton');
    const factory = vi.fn(async () => {
      await Promise.resolve();
      return 7;
    });

    registry.register({ token, factory });

    const [first, second] = await Promise.all([
      Promise.resolve(registry.get(token)),
      Promise.resolve(registry.get(token)),
    ]);

    expect(first).toBe(7);
    expect(second).toBe(7);
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
