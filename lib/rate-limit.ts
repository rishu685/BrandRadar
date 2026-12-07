import { NextResponse } from 'next/server';

export type RateLimitConfig = {
  /** Unique namespace for the endpoint (e.g. 'crawler-audit', 'search-visibility'). */
  keyPrefix: string;
  /** Maximum requests allowed within windowMs. */
  limit: number;
  /** Window duration in milliseconds. */
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
};

type Bucket = {
  timestamps: number[];
};

const buckets = new Map<string, Bucket>();
let lastPruneAt = 0;

function pruneExpiredBuckets(now: number, maxWindowMs: number) {
  if (now - lastPruneAt < 60_000) return;
  lastPruneAt = now;
  for (const [key, bucket] of buckets.entries()) {
    const valid = bucket.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (valid.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = valid;
    }
  }
}

/**
 * Extracts a normalized client identifier from standard proxy headers.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown-client';
}

/**
 * Sliding-window rate limiter.
 */
export function checkRateLimit(request: Request, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  pruneExpiredBuckets(now, Math.max(config.windowMs, 60_000));

  const clientIp = getClientIp(request);
  const bucketKey = `${config.keyPrefix}:${clientIp}`;
  const bucket = buckets.get(bucketKey) ?? { timestamps: [] };

  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < config.windowMs);

  if (bucket.timestamps.length >= config.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const resetAtMs = oldest + config.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now) / 1000));
    buckets.set(bucketKey, bucket);
    return {
      allowed: false,
      limit: config.limit,
      remaining: 0,
      retryAfterSeconds,
      resetAtMs,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(bucketKey, bucket);

  const resetAtMs = (bucket.timestamps[0] ?? now) + config.windowMs;
  return {
    allowed: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
    resetAtMs,
  };
}

/**
 * Builds a standardized 429 Too Many Requests response with Retry-After headers.
 */
export function rateLimitExceededResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    {
      message: 'Too many requests. Please wait before trying again.',
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(result.retryAfterSeconds),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': String(result.remaining),
        'X-RateLimit-Reset': String(Math.ceil(result.resetAtMs / 1000)),
      },
    },
  );
}

/**
 * Clears all in-memory rate-limit buckets (for testing).
 */
export function resetRateLimitsForTest() {
  buckets.clear();
  lastPruneAt = 0;
}
