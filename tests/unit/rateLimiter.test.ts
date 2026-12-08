import { describe, expect, it } from 'vitest';
import {
  AuthLockoutLimiter,
  SlidingWindowRateLimiter,
} from '../../server/security/rateLimiter.ts';

describe('SEC-01 Unit: SlidingWindowRateLimiter & AuthLockoutLimiter', () => {
  it('enforces sliding window limits and resets after TTL window elapses', () => {
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 3,
      maxEntries: 100,
    });

    const t0 = 1_000_000;
    expect(limiter.check('10.0.0.1', t0)).toBe(true);
    expect(limiter.check('10.0.0.1', t0 + 1000)).toBe(true);
    expect(limiter.check('10.0.0.1', t0 + 2000)).toBe(true);
    expect(limiter.check('10.0.0.1', t0 + 3000)).toBe(false);

    // After 60 seconds pass from earliest timestamps, entries expire
    expect(limiter.check('10.0.0.1', t0 + 60_001)).toBe(true);
  });

  it('prunes expired buckets and caps total memory entries at maxEntries', () => {
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 10_000,
      maxRequests: 5,
      maxEntries: 50,
    });

    const t0 = 5_000_000;
    for (let i = 0; i < 500; i++) {
      limiter.check(`ip-${i}`, t0 + i);
      expect(limiter.size()).toBeLessThanOrEqual(50);
    }

    expect(limiter.size()).toBe(50);

    // Advance past windowMs and prune -> all stale buckets evicted
    const removed = limiter.prune(t0 + 20_000);
    expect(removed).toBe(50);
    expect(limiter.size()).toBe(0);
  });

  it('AuthLockoutLimiter locks after maxFailures, caps capacity, and preserves active lockouts during eviction', () => {
    const lockouts = new AuthLockoutLimiter({
      windowMs: 60_000,
      maxFailures: 5,
      lockoutMs: 15 * 60_000,
      maxEntries: 5,
    });

    const t0 = 2_000_000;
    // Lock attacker IP
    for (let i = 0; i < 4; i++) {
      expect(lockouts.recordFailure('attacker', t0 + i * 100)).toBe(false);
    }
    expect(lockouts.recordFailure('attacker', t0 + 500)).toBe(true);
    expect(lockouts.getLockoutRemainingMs('attacker', t0 + 1000)).toBeGreaterThan(0);

    // Flood with single-failure unlocked keys beyond maxEntries=5
    for (let i = 0; i < 20; i++) {
      lockouts.recordFailure(`noise-${i}`, t0 + 2000 + i);
      expect(lockouts.size()).toBeLessThanOrEqual(5);
    }

    // Active lockout for attacker must still be preserved
    expect(lockouts.getLockoutRemainingMs('attacker', t0 + 5000)).toBeGreaterThan(0);

    // Expired unlocked buckets get pruned after windowMs while active lockout stays
    lockouts.prune(t0 + 120_000);
    expect(lockouts.getLockoutRemainingMs('attacker', t0 + 120_000)).toBeGreaterThan(0);

    // Once lockout expires after 15 minutes, remaining becomes 0 and prune removes it
    expect(lockouts.getLockoutRemainingMs('attacker', t0 + 16 * 60_000)).toBe(0);
    lockouts.prune(t0 + 16 * 60_000);
    expect(lockouts.size()).toBe(0);
  });
});
