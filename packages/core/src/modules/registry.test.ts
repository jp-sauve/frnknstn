import { describe, expect, it } from 'vitest';
import type { ModuleDefinition } from './definition.js';
import { ModuleRegistry } from './registry.js';

describe('ModuleRegistry', () => {
  function makeModule(id: string): ModuleDefinition {
    return {
      id,
      version: '1.0.0',
    };
  }

  it('register creates a pending instance with undefined exports', () => {
    const registry = new ModuleRegistry();

    registry.register(makeModule('search'));

    expect(registry.get('search')).toEqual({
      id: 'search',
      version: '1.0.0',
      state: 'pending',
      exports: undefined,
    });
  });

  it('setState and setExports update the stored instance', () => {
    const registry = new ModuleRegistry();

    registry.register(makeModule('dashboard'));
    registry.setState('dashboard', 'ready');
    registry.setExports('dashboard', { routes: [{ path: '/dash', handler: {} }] });

    expect(registry.get('dashboard')).toEqual({
      id: 'dashboard',
      version: '1.0.0',
      state: 'ready',
      exports: { routes: [{ path: '/dash', handler: {} }] },
    });
  });

  it('get returns undefined for unknown module id', () => {
    const registry = new ModuleRegistry();

    expect(registry.get('unknown')).toBeUndefined();
  });

  it('all returns every registered module instance', () => {
    const registry = new ModuleRegistry();

    registry.register(makeModule('notifications'));
    registry.register(makeModule('search'));

    const all = registry.all();

    expect(all).toHaveLength(2);
    expect(all.map((module) => module.id)).toEqual(['notifications', 'search']);
    expect(all.every((module) => module.state === 'pending')).toBe(true);
  });
});
