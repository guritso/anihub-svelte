const cache = new Map();

export const DEFAULT_TTL_MS = 5 * 60 * 1000;
const MAX_STALE_MS = 24 * 60 * 60 * 1000;

/**
 * Retrieve a fresh cached entry if it exists and has not expired.
 */
export function getFresh(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp < entry.ttlMs) {
        return entry.data;
    }
    return null;
}

/**
 * Retrieve a stale cached entry as a fallback when an upstream API fails.
 */
export function getStale(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp < MAX_STALE_MS) {
        return entry.data;
    }
    cache.delete(key);
    return null;
}

/**
 * Store a value in the in-memory server cache.
 */
export function setCached(key, data, ttlMs = DEFAULT_TTL_MS) {
    cache.set(key, {
        data,
        timestamp: Date.now(),
        ttlMs,
    });
}
