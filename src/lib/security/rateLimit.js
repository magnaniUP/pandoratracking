/**
 * Limitador de taxa (Rate Limiter) em memória para proteção contra força bruta.
 * Compatível com rotas serverless e Node.js tradicional.
 */

const attemptsStore = new Map();

function pruneExpired(now) {
  for (const [key, entry] of attemptsStore.entries()) {
    if (entry.resetAt <= now) {
      attemptsStore.delete(key);
    }
  }
}

export function checkRateLimit(key, { maxAttempts = 5, windowMs = 15 * 60 * 1000 } = {}) {
  const now = Date.now();
  pruneExpired(now);

  const entry = attemptsStore.get(key);
  if (!entry || entry.resetAt <= now) {
    return {
      allowed: true,
      remaining: maxAttempts,
      retryAfterSeconds: 0,
    };
  }

  const remaining = Math.max(0, maxAttempts - entry.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

  return {
    allowed: entry.count < maxAttempts,
    remaining,
    retryAfterSeconds,
  };
}

export function recordFailedAttempt(key, { windowMs = 15 * 60 * 1000 } = {}) {
  const now = Date.now();
  const existing = attemptsStore.get(key);

  if (!existing || existing.resetAt <= now) {
    attemptsStore.set(key, {
      count: 1,
      resetAt: now + windowMs,
    });
    return 1;
  }

  existing.count += 1;
  return existing.count;
}

export function clearRateLimit(key) {
  attemptsStore.delete(key);
}
