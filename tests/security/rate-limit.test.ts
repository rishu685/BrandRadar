import { describe, it, expect, beforeEach } from 'vitest';
import {
  checkRateLimit,
  rateLimitExceededResponse,
  resetRateLimitsForTest,
} from '@/lib/rate-limit';

describe('Rate Limiting (lib/rate-limit)', () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it('allows requests up to the configured limit and rejects excess with 429', async () => {
    const config = { keyPrefix: 'test-endpoint', limit: 3, windowMs: 60_000 };

    for (let i = 0; i < 3; i++) {
      const req = new Request('http://localhost:3000/api/test', {
        headers: { 'x-forwarded-for': '203.0.113.10' },
      });
      const res = checkRateLimit(req, config);
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(2 - i);
    }

    const blockedReq = new Request('http://localhost:3000/api/test', {
      headers: { 'x-forwarded-for': '203.0.113.10' },
    });
    const blocked = checkRateLimit(blockedReq, config);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    const response = rateLimitExceededResponse(blocked);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe(String(blocked.retryAfterSeconds));
  });

  it('isolates rate limits across distinct client IPs', () => {
    const config = { keyPrefix: 'test-endpoint', limit: 1, windowMs: 60_000 };

    const reqA = new Request('http://localhost:3000/api/test', {
      headers: { 'x-forwarded-for': '203.0.113.1' },
    });
    const reqB = new Request('http://localhost:3000/api/test', {
      headers: { 'x-forwarded-for': '203.0.113.2' },
    });

    expect(checkRateLimit(reqA, config).allowed).toBe(true);
    expect(checkRateLimit(reqA, config).allowed).toBe(false);
    expect(checkRateLimit(reqB, config).allowed).toBe(true);
  });
});
