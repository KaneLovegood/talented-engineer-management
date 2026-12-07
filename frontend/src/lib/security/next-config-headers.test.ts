import { describe, expect, it } from 'vitest';

import nextConfig from '../../../next.config';

describe('next.config security headers', () => {
  it('defines baseline security headers for HTML and public routes', async () => {
    if (typeof nextConfig.headers !== 'function') {
      throw new Error('Expected nextConfig.headers to be a function');
    }
    const rules = await nextConfig.headers();
    const rootRule = rules.find((rule) => rule.source === '/:path*');
    expect(rootRule).toBeDefined();

    const headerMap = Object.fromEntries(
      (rootRule?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]),
    );
    expect(headerMap['x-content-type-options']).toBe('nosniff');
    expect(headerMap['x-frame-options']).toBe('SAMEORIGIN');
    expect(headerMap['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });
});
