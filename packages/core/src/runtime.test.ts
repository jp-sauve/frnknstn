import { describe, expect, it } from 'vitest';
import { ModuleInitializationError } from './errors.js';
import { createRuntime } from './runtime.js';
import { createServiceToken } from './services/token.js';

describe('createRuntime', () => {
  it('starts in created state', () => {
    const runtime = createRuntime({ modules: [] });

    expect(runtime.state).toBe('created');
  });

  it('transitions created -> resolving -> initializing -> ready on start', async () => {
    const transitions: string[] = [];
    const runtime = createRuntime({
      modules: [],
      onLifecycleChange: (state) => {
        transitions.push(state);
      },
    });

    await runtime.start();

    expect(transitions).toEqual(['resolving', 'initializing', 'ready']);
    expect(runtime.state).toBe('ready');
  });

  it('initializes dependent modules in order', async () => {
    const order: string[] = [];
    const runtime = createRuntime({
      modules: [
        {
          id: 'a',
          version: '1.0.0',
          setup: () => {
            order.push('a');
          },
        },
        {
          id: 'b',
          version: '1.0.0',
          dependencies: ['a'],
          setup: () => {
            order.push('b');
          },
        },
      ],
    });

    await runtime.start();

    expect(order).toEqual(['a', 'b']);
  });

  it('stores module exports and exposes ready module state', async () => {
    const runtime = createRuntime({
      modules: [
        {
          id: 'search',
          version: '1.0.0',
          setup: () => ({
            routes: [{ path: '/search', handler: {} }],
          }),
        },
      ],
    });

    await runtime.start();

    const module = runtime.getModule<{ routes: Array<{ path: string }> }>('search');
    expect(module?.state).toBe('ready');
    expect(module?.exports?.routes[0]?.path).toBe('/search');
  });

  it('resolves services from runtime options and module registrations', async () => {
    const hostToken = createServiceToken<string>('host-service');
    const moduleToken = createServiceToken<string>('module-service');

    const runtime = createRuntime({
      services: [
        {
          token: hostToken,
          factory: () => 'host-value',
        },
      ],
      modules: [
        {
          id: 'notifications',
          version: '1.0.0',
          services: [
            {
              token: moduleToken,
              factory: () => 'module-value',
            },
          ],
        },
      ],
    });

    await runtime.start();

    expect(runtime.getService(hostToken)).toBe('host-value');
    expect(runtime.tryGetService(moduleToken)).toBe('module-value');
  });

  it('disposes modules in reverse initialization order and ends disposed', async () => {
    const disposed: string[] = [];
    const runtime = createRuntime({
      modules: [
        {
          id: 'a',
          version: '1.0.0',
          dispose: () => {
            disposed.push('a');
          },
        },
        {
          id: 'b',
          version: '1.0.0',
          dependencies: ['a'],
          dispose: () => {
            disposed.push('b');
          },
        },
      ],
    });

    await runtime.start();
    await runtime.dispose();

    expect(disposed).toEqual(['b', 'a']);
    expect(runtime.state).toBe('disposed');
  });

  it('moves runtime and module to error state when setup throws', async () => {
    const runtime = createRuntime({
      modules: [
        {
          id: 'broken',
          version: '1.0.0',
          setup: () => {
            throw new Error('boom');
          },
        },
      ],
    });

    await expect(runtime.start()).rejects.toBeInstanceOf(ModuleInitializationError);
    expect(runtime.state).toBe('error');
    expect(runtime.getModule('broken')?.state).toBe('error');
  });
});
