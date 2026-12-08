/**
 * Creates a lightweight in-memory sliding-window rate limiter.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 30 } = {}) {
  const hits = new Map();

  return function isAllowed(key) {
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}
