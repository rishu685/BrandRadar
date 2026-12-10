import { NextResponse } from 'next/server';
import { z } from 'zod';
import { safeFetchText, UnsafeUrlError, ResponseTooLargeError } from '@/lib/safe-fetch';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';
import { normalizeUrlInput } from '@/lib/url-utils';

const validateInputSchema = z.object({
  url: z.string().trim().transform(normalizeUrlInput).pipe(z.string().url().max(500)),
});

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    keyPrefix: 'llms-txt',
    limit: 20,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const body = await request.json().catch(() => null);
  const input = validateInputSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json({ message: 'Enter a valid URL' }, { status: 400 });
  }

  const parsedUrl = new URL(input.data.url);
  const targetLlmsUrl = `${parsedUrl.origin}/llms.txt`;

  let content = '';
  let found = false;
  let statusCode = 404;

  try {
    const res = await safeFetchText(targetLlmsUrl, {
      timeoutMs: 4000,
      maxBytes: 512 * 1024, // 512 KB limit for llms.txt
      maxRedirects: 3,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BrandRadarBot/1.0; +https://brandradar.dev)',
      },
    });
    statusCode = res.status;

    if (res.ok) {
      content = res.text;
      found = true;
    }
  } catch (error) {
    if (error instanceof UnsafeUrlError) {
      return NextResponse.json({ message: error.message }, { status: error.statusCode });
    }
    if (error instanceof ResponseTooLargeError) {
      return NextResponse.json({ message: 'Target /llms.txt exceeds maximum allowed size' }, { status: 413 });
    }
    statusCode = 500;
  }

  // Validate format
  const hasH1 = content.includes('# ');
  const hasBlockquote = content.includes('> ');
  const linkCount = (content.match(/\[.*?\]\(.*?\)/g) || []).length;
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const estimatedTokens = Math.round(wordCount * 1.3);

  const passedChecks = [];
  const warnings = [];

  if (found) {
    passedChecks.push('File reachable at /llms.txt');
    if (hasH1) passedChecks.push('Contains main project H1 heading');
    else warnings.push('Missing top-level H1 project title (# Brand)');

    if (hasBlockquote) passedChecks.push('Contains concise elevator summary blockquote (> Summary)');
    else warnings.push('Recommended to include a blockquote summary (> ...) for AI snippets');

    if (linkCount >= 3) passedChecks.push(`Contains ${linkCount} structured markdown links`);
    else warnings.push('Add more key documentation and guide links');
  } else {
    warnings.push(`No /llms.txt found at ${targetLlmsUrl} (HTTP ${statusCode})`);
  }

  return NextResponse.json({
    targetLlmsUrl,
    found,
    statusCode,
    hasH1,
    hasBlockquote,
    linkCount,
    wordCount,
    estimatedTokens,
    passedChecks,
    warnings,
    rawContent: content,
  });
}
