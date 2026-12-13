const CACHE_TTL_MS = 36e5;
const MAX_CACHE_SIZE = 50;
const cache = new Map();
const evictOldest = () => {
	if (cache.size <= MAX_CACHE_SIZE) return;
	let oldestKey = null;
	let oldestTs = Infinity;
	for (const [k, v] of cache) {
		if (v.timestamp < oldestTs) {
			oldestTs = v.timestamp;
			oldestKey = k;
		}
	}
	if (oldestKey) cache.delete(oldestKey);
};
/** Returns the cached entry if it exists and is still within TTL, else null. */
export const getCachedScan = (key) => {
	const entry = cache.get(key);
	if (!entry) return null;
	if (Date.now() - entry.timestamp >= CACHE_TTL_MS) return null;
	return entry;
};
/**
* Writes a result. Concurrent scans for the same key can race; we prefer the
* newer timestamp so a slow-completing scan never overwrites a faster, fresher one.
*/
export const setCachedScan = (key, results, timestamp) => {
	const existing = cache.get(key);
	if (existing && existing.timestamp >= timestamp) return;
	cache.set(key, {
		results,
		timestamp
	});
	evictOldest();
};
/** Test-only escape hatch — clears the entire cache. */
export const clearScanCache = () => {
	cache.clear();
};
export { CACHE_TTL_MS, MAX_CACHE_SIZE };
