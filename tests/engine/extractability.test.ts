import { describe, it, expect } from 'vitest';
import { analyzeHtmlExtractability } from '@/lib/extractability';

describe('AI Extractability & Schema Analyzer (lib/extractability)', () => {
  it('scores an SSR page with Organization + FAQPage JSON-LD highly', () => {
    const bodyText = Array.from({ length: 180 }, (_, i) => `word${i}`).join(' ');
    const html = `<!doctype html>
<html>
  <head>
    <title>BrandRadar | AI Search Visibility</title>
    <meta name="description" content="Track brand citations across ChatGPT, Gemini, and Perplexity." />
    <link rel="canonical" href="https://brandradar.dev/" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "name": "BrandRadar" },
          { "@type": "FAQPage", "mainEntity": [] }
        ]
      }
    </script>
  </head>
  <body>
    <h1>BrandRadar</h1>
    <h2>How AI Search Works</h2>
    <p>${bodyText}</p>
    <a href="/pricing">Pricing</a>
    <a href="/crawler-audit">Crawler Audit</a>
  </body>
</html>`;

    const result = analyzeHtmlExtractability(html, 'https://brandradar.dev/', 200);
    expect(result.score).toBe(100);
    expect(result.scoreLabel).toBe('AI-Ready');
    expect(result.isLikelySpaShell).toBe(false);
    expect(result.schema.hasOrganization).toBe(true);
    expect(result.schema.hasFaq).toBe(true);
    expect(result.schema.foundTypes).toContain('Organization');
    expect(result.schema.foundTypes).toContain('FAQPage');
    expect(result.warnings).toHaveLength(0);
    expect(result.generatedLlmsTxt).toContain('# BrandRadar');
    expect(result.generatedLlmsTxt).toContain('https://brandradar.dev/pricing');
  });

  it('flags an empty client-side SPA shell and generates JSON-LD + llms.txt fixes', () => {
    const spaHtml = `<!doctype html>
<html>
  <head><title>App</title></head>
  <body>
    <div id="root"></div>
    <script src="/bundle.js"></script>
  </body>
</html>`;

    const result = analyzeHtmlExtractability(spaHtml, 'https://example.com/', 200);
    expect(result.isLikelySpaShell).toBe(true);
    expect(result.score).toBeLessThan(30);
    expect(result.scoreLabel).toBe('Blocked / Empty');
    expect(result.warnings.some((w) => w.includes('SPA shell'))).toBe(true);
    expect(result.generatedJsonLd).toContain('"@type": "Organization"');
    expect(result.generatedJsonLd).toContain('"@type": "FAQPage"');
    expect(result.generatedLlmsTxt).toContain('# App');
  });
});
