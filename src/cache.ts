// FILE: src/cache.ts
import {LRUCache} from 'lru-cache';

const ttlSeconds = Number(process.env.CACHE_TTL_SECONDS || 900);
const max = Number(process.env.CACHE_MAX_ITEMS || 500);

export const cache = new LRUCache<string, any>({
  max,
  ttl: ttlSeconds * 1000,
});

export default cache;
