import type Redis from 'ioredis';

import {
  REFERENCE_CACHE_KEYS,
  ReferenceCacheService,
} from '../../../../src/common/cache/reference-cache.service';

describe('ReferenceCacheService', () => {
  it('uses Redis when client is ready and invalidates on write', async () => {
    const store = new Map<string, string>();
    const mockRedis = {
      del: jest.fn(async (...keys: string[]) => {
        keys.forEach((k) => store.delete(k));
        return keys.length;
      }),
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      quit: jest.fn(async () => 'OK'),
      set: jest.fn(async (key: string, val: string) => {
        store.set(key, val);
        return 'OK';
      }),
      status: 'ready',
    } as unknown as Redis;

    const cache = new ReferenceCacheService(undefined, mockRedis);
    const loader = jest.fn(async () => ({ systemName: 'KSTN' }));

    const first = await cache.getOrSet(REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC, loader, 300);
    const second = await cache.getOrSet(REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC, loader, 300);

    expect(first).toEqual({ systemName: 'KSTN' });
    expect(second).toEqual({ systemName: 'KSTN' });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(mockRedis.set).toHaveBeenCalledWith(
      REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC,
      JSON.stringify({ systemName: 'KSTN' }),
      'EX',
      300,
    );

    await cache.invalidate(REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC);
    await cache.getOrSet(REFERENCE_CACHE_KEYS.SYSTEM_CONFIG_PUBLIC, loader, 300);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('falls back to in-memory TTL cache when Redis is null', async () => {
    const cache = new ReferenceCacheService(undefined, null, true);
    const loader = jest.fn(async () => [{ code: 'CNTT', name: 'Khoa CNTT' }]);

    const a = await cache.getOrSet(REFERENCE_CACHE_KEYS.FACULTIES_ALL, loader, 60);
    const b = await cache.getOrSet(REFERENCE_CACHE_KEYS.FACULTIES_ALL, loader, 60);

    expect(a).toEqual(b);
    expect(loader).toHaveBeenCalledTimes(1);

    await cache.invalidate(REFERENCE_CACHE_KEYS.FACULTIES_ALL);
    await cache.getOrSet(REFERENCE_CACHE_KEYS.FACULTIES_ALL, loader, 60);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('acts as pass-through by default in Jest test environment', async () => {
    const cache = new ReferenceCacheService();
    const loader = jest.fn(async () => ({ ok: true }));

    await cache.getOrSet(REFERENCE_CACHE_KEYS.ROLES_ALL, loader);
    await cache.getOrSet(REFERENCE_CACHE_KEYS.ROLES_ALL, loader);

    expect(loader).toHaveBeenCalledTimes(2);
  });
});
