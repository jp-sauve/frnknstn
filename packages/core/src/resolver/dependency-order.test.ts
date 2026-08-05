import { describe, expect, it } from 'vitest';
import { CyclicDependencyError, MissingDependencyError } from '../errors.js';
import { resolveModuleOrder } from './dependency-order.js';

describe('resolveModuleOrder', () => {
  it('resolves a linear chain in dependency order', () => {
    const order = resolveModuleOrder([
      { id: 'a', dependencies: [] },
      { id: 'b', dependencies: ['a'] },
      { id: 'c', dependencies: ['b'] },
    ]);

    expect(order).toEqual(['a', 'b', 'c']);
  });

  it('resolves a diamond dependency graph', () => {
    const order = resolveModuleOrder([
      { id: 'a', dependencies: [] },
      { id: 'b', dependencies: ['a'] },
      { id: 'c', dependencies: ['a'] },
      { id: 'd', dependencies: ['b', 'c'] },
    ]);

    expect(order).toEqual(['a', 'b', 'c', 'd']);
  });

  it('uses alphabetical order when there are no dependencies', () => {
    const order = resolveModuleOrder([
      { id: 'z', dependencies: [] },
      { id: 'm', dependencies: [] },
      { id: 'a', dependencies: [] },
    ]);

    expect(order).toEqual(['a', 'm', 'z']);
  });

  it('throws MissingDependencyError with correct fields for unknown dependency', () => {
    expect(() =>
      resolveModuleOrder([
        { id: 'dashboard', dependencies: ['notifications'] },
        { id: 'search', dependencies: [] },
      ]),
    ).toThrowError(MissingDependencyError);

    try {
      resolveModuleOrder([
        { id: 'dashboard', dependencies: ['notifications'] },
        { id: 'search', dependencies: [] },
      ]);
    } catch (error) {
      expect(error).toBeInstanceOf(MissingDependencyError);
      expect((error as MissingDependencyError).moduleId).toBe('dashboard');
      expect((error as MissingDependencyError).missingDependencyId).toBe('notifications');
    }
  });

  it('throws CyclicDependencyError for a two-node cycle', () => {
    expect(() =>
      resolveModuleOrder([
        { id: 'a', dependencies: ['b'] },
        { id: 'b', dependencies: ['a'] },
      ]),
    ).toThrowError(CyclicDependencyError);
  });

  it('throws CyclicDependencyError for a three-node cycle', () => {
    expect(() =>
      resolveModuleOrder([
        { id: 'a', dependencies: ['b'] },
        { id: 'b', dependencies: ['c'] },
        { id: 'c', dependencies: ['a'] },
      ]),
    ).toThrowError(CyclicDependencyError);
  });

  it('resolves the canonical demo graph order', () => {
    const order = resolveModuleOrder([
      { id: 'notifications', dependencies: [] },
      { id: 'search', dependencies: [] },
      { id: 'dashboard', dependencies: ['notifications'] },
    ]);

    expect(order).toEqual(['notifications', 'search', 'dashboard']);
  });
});
