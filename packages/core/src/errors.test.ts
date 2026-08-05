import { describe, expect, it } from 'vitest';
import type { ZodIssue } from 'zod';
import {
  ConfigValidationError,
  CyclicDependencyError,
  FrnknstnError,
  ManifestValidationError,
  MissingDependencyError,
  ModuleInitializationError,
  ServiceNotFoundError,
} from './errors.js';

describe('errors', () => {
  const issues: ZodIssue[] = [
    {
      code: 'custom',
      message: 'Invalid value.',
      path: ['modules', 0, 'id'],
    },
  ];

  it('creates ManifestValidationError with expected fields', () => {
    const error = new ManifestValidationError(issues);

    expect(error).toBeInstanceOf(FrnknstnError);
    expect(error.code).toBe('MANIFEST_VALIDATION_ERROR');
    expect(error.message).toBe('Manifest validation failed.');
    expect(error.issues).toBe(issues);
  });

  it('creates MissingDependencyError with expected fields', () => {
    const error = new MissingDependencyError('dashboard', 'notifications');

    expect(error).toBeInstanceOf(FrnknstnError);
    expect(error.code).toBe('MISSING_DEPENDENCY');
    expect(error.message).toContain('dashboard');
    expect(error.message).toContain('notifications');
    expect(error.moduleId).toBe('dashboard');
    expect(error.missingDependencyId).toBe('notifications');
  });

  it('creates CyclicDependencyError with expected fields', () => {
    const error = new CyclicDependencyError(['a', 'b', 'a']);

    expect(error).toBeInstanceOf(FrnknstnError);
    expect(error.code).toBe('CYCLIC_DEPENDENCY');
    expect(error.message).toContain('a -> b -> a');
    expect(error.cycle).toEqual(['a', 'b', 'a']);
  });

  it('creates ModuleInitializationError with expected fields', () => {
    const cause = new Error('boom');
    const error = new ModuleInitializationError('search', cause);

    expect(error).toBeInstanceOf(FrnknstnError);
    expect(error.code).toBe('MODULE_INITIALIZATION_ERROR');
    expect(error.message).toContain('search');
    expect(error.moduleId).toBe('search');
    expect(error.cause).toBe(cause);
  });

  it('creates ServiceNotFoundError with expected fields', () => {
    const error = new ServiceNotFoundError('feature-flags');

    expect(error).toBeInstanceOf(FrnknstnError);
    expect(error.code).toBe('SERVICE_NOT_FOUND');
    expect(error.message).toContain('feature-flags');
    expect(error.tokenId).toBe('feature-flags');
  });

  it('creates ConfigValidationError with expected fields', () => {
    const error = new ConfigValidationError('notifications', issues);

    expect(error).toBeInstanceOf(FrnknstnError);
    expect(error.code).toBe('CONFIG_VALIDATION_ERROR');
    expect(error.message).toContain('notifications');
    expect(error.moduleId).toBe('notifications');
    expect(error.issues).toBe(issues);
  });
});
