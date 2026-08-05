import type { ZodIssue } from 'zod';

export class FrnknstnError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'FrnknstnError';
    this.code = code;
  }
}

export class ManifestValidationError extends FrnknstnError {
  readonly issues: ZodIssue[];

  constructor(issues: ZodIssue[]) {
    super('Manifest validation failed.', 'MANIFEST_VALIDATION_ERROR');
    this.name = 'ManifestValidationError';
    this.issues = issues;
  }
}

export class MissingDependencyError extends FrnknstnError {
  readonly moduleId: string;
  readonly missingDependencyId: string;

  constructor(moduleId: string, missingDependencyId: string) {
    super(
      `Module "${moduleId}" is missing dependency "${missingDependencyId}".`,
      'MISSING_DEPENDENCY',
    );
    this.name = 'MissingDependencyError';
    this.moduleId = moduleId;
    this.missingDependencyId = missingDependencyId;
  }
}

export class CyclicDependencyError extends FrnknstnError {
  readonly cycle: string[];

  constructor(cycle: string[]) {
    super(`Cyclic dependency detected: ${cycle.join(' -> ')}.`, 'CYCLIC_DEPENDENCY');
    this.name = 'CyclicDependencyError';
    this.cycle = cycle;
  }
}

export class ModuleInitializationError extends FrnknstnError {
  readonly moduleId: string;
  override readonly cause: unknown;

  constructor(moduleId: string, cause: unknown) {
    super(`Failed to initialize module "${moduleId}".`, 'MODULE_INITIALIZATION_ERROR');
    this.name = 'ModuleInitializationError';
    this.moduleId = moduleId;
    this.cause = cause;
  }
}

export class ServiceNotFoundError extends FrnknstnError {
  readonly tokenId: string;

  constructor(tokenId: string) {
    super(`Service not found for token "${tokenId}".`, 'SERVICE_NOT_FOUND');
    this.name = 'ServiceNotFoundError';
    this.tokenId = tokenId;
  }
}

export class ConfigValidationError extends FrnknstnError {
  readonly moduleId: string;
  readonly issues: ZodIssue[];

  constructor(moduleId: string, issues: ZodIssue[]) {
    super(
      `Configuration validation failed for module "${moduleId}".`,
      'CONFIG_VALIDATION_ERROR',
    );
    this.name = 'ConfigValidationError';
    this.moduleId = moduleId;
    this.issues = issues;
  }
}
