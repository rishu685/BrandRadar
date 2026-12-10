import { NextResponse } from 'next/server';
import { z } from 'zod';
import { safeFetchText, UnsafeUrlError, ResponseTooLargeError } from '@/lib/safe-fetch';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';
import { normalizeUrlInput } from '@/lib/url-utils';
import { analyzeHtmlExtractability } from '@/lib/extractability';

const extractabilityInputSchema = z.object({
  url: z.string().trim().transform(normalizeUrlInput).pipe(z.string().url().max(500)),
});

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    keyPrefix: 'extractability',
    limit: 20,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const body = await request.json().catch(() => null);
  const input = extractabilityInputSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json({ message: 'Enter a valid URL' }, { status: 400 });
  }

  try {
    const res = await safeFetchText(input.data.url, {
      timeoutMs: 6000,
      maxBytes: 1024 * 1024, // 1 MB HTML cap
      maxRedirects: 3,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BrandRadarBot/1.0; +https://brandradar.dev)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { message: `Target page returned HTTP ${res.status}` },
        { status: 422 },
      );
    }

    const analysis = analyzeHtmlExtractability(res.text, res.finalUrl, res.status);
    return NextResponse.json(analysis);
  } catch (error) {
    if (error instanceof UnsafeUrlError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }
    if (error instanceof ResponseTooLargeError) {
      return NextResponse.json(
        { message: 'Target HTML page exceeds maximum 1 MB analysis limit' },
        { status: 413 },
      );
    }
    return NextResponse.json(
      { message: 'Unable to fetch target page. Verify the URL is reachable.' },
      { status: 502 },
    );
  }
}
