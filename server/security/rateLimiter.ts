export interface SlidingRateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxEntries?: number;
}

export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxEntries: number;
  private readonly buckets = new Map<string, number[]>();
  private opCount = 0;

  constructor(options: SlidingRateLimiterOptions) {
    this.windowMs = Math.max(1, options.windowMs);
    this.maxRequests = Math.max(1, options.maxRequests);
    this.maxEntries = Math.max(1, options.maxEntries ?? 10_000);
  }

  prune(nowMs = Date.now()): number {
    let removed = 0;
    const cutoff = nowMs - this.windowMs;
    for (const [key, timestamps] of this.buckets.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.buckets.delete(key);
        removed += 1;
      } else if (recent.length !== timestamps.length) {
        this.buckets.set(key, recent);
      }
    }
    return removed;
  }

  check(key: string, nowMs = Date.now()): boolean {
    this.opCount += 1;
    if (this.buckets.size >= this.maxEntries || this.opCount % 256 === 0) {
      this.prune(nowMs);
    }

    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(key);

    if (!existing && this.buckets.size >= this.maxEntries) {
      // Evict oldest tracked bucket (insertion order acts as LRU because we re-insert on touch)
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }

    const recent = existing ? existing.filter((ts) => ts > cutoff) : [];
    if (recent.length >= this.maxRequests) {
      // Refresh LRU position
      this.buckets.delete(key);
      this.buckets.set(key, recent);
      return false;
    }

    recent.push(nowMs);
    this.buckets.delete(key);
    this.buckets.set(key, recent);
    return true;
  }

  size(): number {
    return this.buckets.size;
  }

  clear(): void {
    this.buckets.clear();
  }
}

export interface LockoutBucket {
  failures: number[];
  lockedUntil: number;
}

export interface AuthLockoutLimiterOptions {
  windowMs: number;
  maxFailures: number;
  lockoutMs: number;
  maxEntries?: number;
}

export class AuthLockoutLimiter {
  private readonly windowMs: number;
  private readonly maxFailures: number;
  private readonly lockoutMs: number;
  private readonly maxEntries: number;
  private readonly buckets = new Map<string, LockoutBucket>();
  private opCount = 0;

  constructor(options: AuthLockoutLimiterOptions) {
    this.windowMs = Math.max(1, options.windowMs);
    this.maxFailures = Math.max(1, options.maxFailures);
    this.lockoutMs = Math.max(1, options.lockoutMs);
    this.maxEntries = Math.max(1, options.maxEntries ?? 10_000);
  }

  prune(nowMs = Date.now()): number {
    let removed = 0;
    const cutoff = nowMs - this.windowMs;
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.lockedUntil > nowMs) {
        continue;
      }
      const recent = bucket.failures.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.buckets.delete(key);
        removed += 1;
      } else {
        bucket.failures = recent;
        bucket.lockedUntil = 0;
      }
    }
    return removed;
  }

  getLockoutRemainingMs(key: string, nowMs = Date.now()): number {
    const bucket = this.buckets.get(key);
    if (!bucket) return 0;
    if (bucket.lockedUntil > nowMs) {
      return bucket.lockedUntil - nowMs;
    }
    const cutoff = nowMs - this.windowMs;
    const recent = bucket.failures.filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      this.buckets.delete(key);
    } else {
      bucket.failures = recent;
      bucket.lockedUntil = 0;
    }
    return 0;
  }

  recordFailure(key: string, nowMs = Date.now()): boolean {
    this.opCount += 1;
    if (this.buckets.size >= this.maxEntries || this.opCount % 256 === 0) {
      this.prune(nowMs);
    }

    const existing = this.buckets.get(key);
    if (!existing && this.buckets.size >= this.maxEntries) {
      // Prefer evicting oldest unlocked bucket so active lockouts are preserved
      let evictKey: string | undefined;
      for (const [k, b] of this.buckets.entries()) {
        if (b.lockedUntil <= nowMs) {
          evictKey = k;
          break;
        }
      }
      if (evictKey === undefined) {
        let soonestExpiry = Infinity;
        for (const [k, b] of this.buckets.entries()) {
          if (b.lockedUntil < soonestExpiry) {
            soonestExpiry = b.lockedUntil;
            evictKey = k;
          }
        }
      }
      if (evictKey !== undefined) {
        this.buckets.delete(evictKey);
      }
    }

    const cutoff = nowMs - this.windowMs;
    const bucket = existing ?? { failures: [], lockedUntil: 0 };
    bucket.failures = bucket.failures.filter((ts) => ts > cutoff);
    bucket.failures.push(nowMs);

    let triggeredLockout = false;
    if (bucket.failures.length >= this.maxFailures) {
      bucket.lockedUntil = nowMs + this.lockoutMs;
      triggeredLockout = true;
    }

    this.buckets.delete(key);
    this.buckets.set(key, bucket);
    return triggeredLockout;
  }

  clear(key: string): void {
    this.buckets.delete(key);
  }

  size(): number {
    return this.buckets.size;
  }
}
