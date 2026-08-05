import { describe, it, expect } from 'vitest';
import { CORE_VERSION } from './index.js';

describe('core version', () => {
  it('exports the expected version', () => {
    expect(CORE_VERSION).toBe('0.0.1');
  });
});
