import { describe, expect, it } from 'vitest';
import { createServiceToken } from './token.js';

describe('createServiceToken', () => {
  it('creates a token with the expected id', () => {
    const token = createServiceToken<number>('x');

    expect(token.id).toBe('x');
  });

  it('returns distinct objects for the same id', () => {
    const first = createServiceToken<number>('shared');
    const second = createServiceToken<number>('shared');

    expect(first).not.toBe(second);
    expect(first.id).toBe('shared');
    expect(second.id).toBe('shared');
  });
});