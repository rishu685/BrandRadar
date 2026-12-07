import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('node:dns/promises', () => ({
  default: {
    lookup: vi.fn(),
  },
}));

import dns from 'node:dns/promises';
import {
  isBlockedIp,
  validateSafePublicUrl,
  safeFetchText,
  UnsafeUrlError,
  ResponseTooLargeError,
} from '@/lib/safe-fetch';

describe('SSRF Protection (lib/safe-fetch)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('blocks private, loopback, link-local, CGNAT, and metadata IPs', () => {
    expect(isBlockedIp('127.0.0.1')).toBe(true);
    expect(isBlockedIp('10.0.0.1')).toBe(true);
    expect(isBlockedIp('172.16.5.4')).toBe(true);
    expect(isBlockedIp('192.168.1.1')).toBe(true);
    expect(isBlockedIp('169.254.169.254')).toBe(true);
    expect(isBlockedIp('100.64.0.1')).toBe(true);
    expect(isBlockedIp('0.0.0.0')).toBe(true);
    expect(isBlockedIp('::1')).toBe(true);
    expect(isBlockedIp('fe80::1')).toBe(true);
    expect(isBlockedIp('fc00::1')).toBe(true);
    expect(isBlockedIp('::ffff:127.0.0.1')).toBe(true);

    expect(isBlockedIp('93.184.216.34')).toBe(false);
    expect(isBlockedIp('1.1.1.1')).toBe(false);
    expect(isBlockedIp('2606:4700:4700::1111')).toBe(false);
  });

  it('rejects non-HTTP(S) protocols, embedded credentials, and localhost', async () => {
    await expect(validateSafePublicUrl('file:///etc/passwd')).rejects.toThrow(UnsafeUrlError);
    await expect(validateSafePublicUrl('ftp://example.com/file')).rejects.toThrow(UnsafeUrlError);
    await expect(validateSafePublicUrl('https://user:pass@example.com')).rejects.toThrow(UnsafeUrlError);
    await expect(validateSafePublicUrl('http://localhost:3000/robots.txt')).rejects.toThrow(UnsafeUrlError);
    await expect(validateSafePublicUrl('http://169.254.169.254/latest/meta-data/')).rejects.toThrow(UnsafeUrlError);
    await expect(validateSafePublicUrl('http://internal.service.local/robots.txt')).rejects.toThrow(UnsafeUrlError);
  });

  it('rejects public hostnames that resolve to private/loopback IPs', async () => {
    vi.mocked(dns.lookup).mockResolvedValue([{ address: '127.0.0.1', family: 4 }] as never);
    await expect(validateSafePublicUrl('https://evil-rebind.example.com/robots.txt')).rejects.toThrow(UnsafeUrlError);
  });

  it('blocks redirects to private destinations', async () => {
    vi.mocked(dns.lookup).mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1:8080/admin' },
      }),
    );

    await expect(safeFetchText('https://example.com/robots.txt')).rejects.toThrow(UnsafeUrlError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('enforces maxBytes while streaming response body', async () => {
    vi.mocked(dns.lookup).mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);

    const oversized = new Uint8Array(2048).fill(65);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(oversized);
        controller.close();
      },
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, { status: 200 }),
    );

    await expect(
      safeFetchText('https://example.com/robots.txt', { maxBytes: 1024 }),
    ).rejects.toThrow(ResponseTooLargeError);
  });

  it('fetches valid public URLs safely', async () => {
    vi.mocked(dns.lookup).mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('User-agent: *\nAllow: /', { status: 200 }),
    );

    const result = await safeFetchText('https://example.com/robots.txt', { maxBytes: 1024 });
    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(result.text).toContain('User-agent: *');
  });
});
