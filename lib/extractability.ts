export type SchemaAuditResult = {
  foundTypes: string[];
  hasOrganization: boolean;
  hasProductOrSoftware: boolean;
  hasFaq: boolean;
  rawBlocksCount: number;
};

export type ExtractabilityAnalysis = {
  targetUrl: string;
  statusCode: number;
  score: number;
  scoreLabel: 'Blocked / Empty' | 'Needs Work' | 'Good' | 'AI-Ready';
  title: string;
  description: string;
  canonicalUrl: string | null;
  wordCount: number;
  h1Count: number;
  h2Count: number;
  isLikelySpaShell: boolean;
  schema: SchemaAuditResult;
  extractedTextPreview: string;
  passedChecks: string[];
  warnings: string[];
  generatedJsonLd: string;
  generatedLlmsTxt: string;
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function stripHtmlToText(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const text = withoutScripts.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(text).replace(/\s+/g, ' ').trim();
}

function extractMetaContent(html: string, nameOrProp: string): string {
  const regex = new RegExp(
    `<meta[^>]+(?:name|property)=["']${nameOrProp}["'][^>]*content=["']([^"']*)["'][^>]*>|<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${nameOrProp}["'][^>]*>`,
    'i',
  );
  const match = html.match(regex);
  return decodeHtmlEntities((match?.[1] ?? match?.[2] ?? '').trim());
}

function collectSchemaTypes(node: unknown, out: Set<string>) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectSchemaTypes(item, out);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj['@type'] === 'string') {
    out.add(obj['@type']);
  } else if (Array.isArray(obj['@type'])) {
    for (const t of obj['@type']) {
      if (typeof t === 'string') out.add(t);
    }
  }
  if (Array.isArray(obj['@graph'])) {
    collectSchemaTypes(obj['@graph'], out);
  }
}

function extractLinks(html: string, baseUrl: string): Array<{ label: string; href: string }> {
  const links: Array<{ label: string; href: string }> = [];
  const seen = new Set<string>();
  const linkRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null && links.length < 8) {
    const rawHref = match[1]?.trim();
    const rawLabel = stripHtmlToText(match[2] ?? '').trim();
    if (!rawHref || !rawLabel || rawLabel.length < 2 || rawLabel.length > 60) continue;

    try {
      const resolved = new URL(rawHref, baseUrl);
      if (resolved.origin !== new URL(baseUrl).origin) continue;
      const href = resolved.toString();
      if (seen.has(href)) continue;
      seen.add(href);
      links.push({ label: rawLabel, href });
    } catch {
      // Ignore malformed hrefs
    }
  }
  return links;
}

/**
 * Analyzes raw HTML for AI crawler extractability, SSR readability,
 * JSON-LD structured data, and generates copy-paste JSON-LD & llms.txt fixes.
 */
export function analyzeHtmlExtractability(
  html: string,
  targetUrl: string,
  statusCode: number,
): ExtractabilityAnalysis {
  const parsedUrl = new URL(targetUrl);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities((titleMatch?.[1] ?? '').trim()) || parsedUrl.hostname;
  const description = extractMetaContent(html, 'description') || extractMetaContent(html, 'og:description');

  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i);
  const canonicalUrl = canonicalMatch?.[1]?.trim() ?? null;

  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  const h2Count = (html.match(/<h2[\s>]/gi) || []).length;

  const plainText = stripHtmlToText(html);
  const words = plainText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const isLikelySpaShell =
    wordCount < 60 &&
    (/id=["'](?:root|__next|app)["']/i.test(html) || /<script/i.test(html));

  // Parse JSON-LD blocks
  const jsonLdRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const foundTypesSet = new Set<string>();
  let rawBlocksCount = 0;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = jsonLdRegex.exec(html)) !== null) {
    rawBlocksCount++;
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      collectSchemaTypes(parsed, foundTypesSet);
    } catch {
      // Malformed JSON-LD block
    }
  }

  const foundTypes = Array.from(foundTypesSet);
  const lowerTypes = foundTypes.map((t) => t.toLowerCase());
  const hasOrganization = lowerTypes.some((t) => t === 'organization' || t === 'corporation');
  const hasProductOrSoftware = lowerTypes.some((t) =>
    ['product', 'softwareapplication', 'webapplication', 'service'].includes(t),
  );
  const hasFaq = lowerTypes.some((t) => t === 'faqpage');

  const passedChecks: string[] = [];
  const warnings: string[] = [];
  let score = 0;

  if (wordCount >= 150 && !isLikelySpaShell) {
    score += 35;
    passedChecks.push(`Server-rendered content readable (${wordCount} words without JS)`);
  } else if (wordCount >= 60) {
    score += 18;
    warnings.push(`Low raw HTML word count (${wordCount} words); AI bots may miss dynamic JS content`);
  } else {
    warnings.push(`Likely client-side SPA shell (${wordCount} visible words without JS); enable SSR/SSG`);
  }

  if (title.length > 0 && title !== parsedUrl.hostname) {
    score += 15;
    passedChecks.push('Contains descriptive <title> tag');
  } else {
    warnings.push('Missing descriptive <title> tag');
  }

  if (description.length >= 30) {
    score += 15;
    passedChecks.push('Contains meta description for AI snippet grounding');
  } else {
    warnings.push('Missing or very short <meta name="description">');
  }

  if (h1Count >= 1 && h2Count >= 1) {
    score += 10;
    passedChecks.push(`Clear heading hierarchy (${h1Count} H1, ${h2Count} H2)`);
  } else {
    warnings.push('Add clear H1 and H2 question/topic headings for better LLM extraction');
  }

  if (canonicalUrl) {
    score += 5;
    passedChecks.push('Canonical URL tag configured');
  } else {
    warnings.push('Add a <link rel="canonical"> tag to consolidate citations');
  }

  if (hasOrganization) {
    score += 10;
    passedChecks.push('Organization JSON-LD schema detected');
  } else {
    warnings.push('Missing Organization JSON-LD schema for entity disambiguation');
  }

  if (hasProductOrSoftware || hasFaq) {
    score += 10;
    passedChecks.push(`Rich AEO schema detected (${foundTypes.join(', ')})`);
  } else {
    warnings.push('Add Product / SoftwareApplication or FAQPage JSON-LD schema');
  }

  const scoreLabel: ExtractabilityAnalysis['scoreLabel'] =
    score >= 80
      ? 'AI-Ready'
      : score >= 55
        ? 'Good'
        : score >= 30
          ? 'Needs Work'
          : 'Blocked / Empty';

  const cleanBrand = title.split(/[|\-–—]/)[0]?.trim() || parsedUrl.hostname;
  const generatedJsonLd = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          name: cleanBrand,
          url: parsedUrl.origin,
          description: description || `${cleanBrand} official website.`,
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What does ${cleanBrand} do?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: description || `${cleanBrand} provides solutions at ${parsedUrl.hostname}.`,
              },
            },
          ],
        },
      ],
    },
    null,
    2,
  );

  const internalLinks = extractLinks(html, parsedUrl.origin);
  const linkLines =
    internalLinks.length > 0
      ? internalLinks.map((l) => `- [${l.label}](${l.href})`)
      : [`- [Home](${parsedUrl.origin})`];

  const generatedLlmsTxt = [
    `# ${cleanBrand}`,
    '',
    `> ${description || `Official documentation and overview for ${cleanBrand}.`}`,
    '',
    `## Key Pages`,
    ...linkLines,
    '',
  ].join('\n');

  return {
    targetUrl,
    statusCode,
    score,
    scoreLabel,
    title,
    description,
    canonicalUrl,
    wordCount,
    h1Count,
    h2Count,
    isLikelySpaShell,
    schema: {
      foundTypes,
      hasOrganization,
      hasProductOrSoftware,
      hasFaq,
      rawBlocksCount,
    },
    extractedTextPreview: plainText.slice(0, 600),
    passedChecks,
    warnings,
    generatedJsonLd,
    generatedLlmsTxt,
  };
}
