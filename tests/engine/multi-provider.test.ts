import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  resolveProviderKeys,
  getActiveEngineList,
  fetchWebGrounding,
} from '@/lib/engine/providers';
import { normalizeUrlInput } from '@/lib/url-utils';
import { formatReportAsMarkdown } from '@/lib/export-report';

describe('Multi-Provider & Grounding Support', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('resolves provider keys with BYOK overrides taking precedence over env vars', () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'env-google-key';
    process.env.OPENAI_API_KEY = '';
    process.env.PERPLEXITY_API_KEY = 'env-pplx-key';

    const resolved = resolveProviderKeys({
      openaiApiKey: 'byok-openai-key',
      perplexityApiKey: 'byok-pplx-key',
      anthropicApiKey: 'byok-anthropic-key',
    });

    expect(resolved.googleApiKey).toBe('env-google-key');
    expect(resolved.openaiApiKey).toBe('byok-openai-key');
    expect(resolved.perplexityApiKey).toBe('byok-pplx-key');
    expect(resolved.anthropicApiKey).toBe('byok-anthropic-key');

    const engines = getActiveEngineList(resolved);
    expect(engines).toEqual(['ChatGPT', 'Gemini', 'Perplexity', 'Claude']);
  });

  it('ignores placeholder API keys', () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'your_google_gemini_api_key';
    const resolved = resolveProviderKeys();
    expect(resolved.googleApiKey).toBeUndefined();
    expect(getActiveEngineList(resolved)).toEqual([]);
  });

  it('fetches web grounding from Serper.dev when configured', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          organic: [
            { title: 'BrandRadar Docs', link: 'https://brandradar.dev', snippet: 'AEO tool' },
          ],
          peopleAlsoAsk: [{ question: 'What is AEO?' }],
        }),
        { status: 200 },
      ),
    );

    const grounding = await fetchWebGrounding('aeo tools', { serperApiKey: 'serper-test' }, 'US');
    expect(grounding).not.toBeNull();
    expect(grounding?.provider).toBe('Serper');
    expect(grounding?.results[0]?.url).toBe('https://brandradar.dev');
    expect(grounding?.relatedQuestions).toEqual(['What is AEO?']);
  });

  it('normalizes URL inputs by prepending https:// when missing', () => {
    expect(normalizeUrlInput('ekamapps.com')).toBe('https://ekamapps.com');
    expect(normalizeUrlInput('  https://brandradar.dev  ')).toBe('https://brandradar.dev');
    expect(normalizeUrlInput('http://example.com')).toBe('http://example.com');
    expect(normalizeUrlInput('')).toBe('');
  });

  it('exports visibility report cleanly as Markdown', () => {
    const md = formatReportAsMarkdown({
      id: 'rep-1',
      type: 'visibility',
      status: 'completed',
      provenance: 'LIVE',
      title: 'BrandRadar',
      description: 'https://brandradar.dev',
      keyword: null,
      triggerRunId: null,
      progress: 100,
      currentStep: 'Report ready',
      errorMessage: null,
      createdAt: '2026-12-09T00:00:00.000Z',
      completedAt: '2026-12-09T00:00:05.000Z',
      visibilitySearch: { website: 'https://brandradar.dev', brand: 'BrandRadar', topic: 'AEO' },
      visibilityResult: {
        overallScore: 88,
        scoreLabel: 'Dominant',
        summary: 'Strong presence.',
        overview: { promptsChecked: 10, brandMentions: 8, websiteCitations: 5, competitorsFound: 3 },
        platformResults: [
          { platform: 'Perplexity', score: 90, promptsChecked: 5, mentions: 4, citations: 3 },
        ],
        promptResults: [
          {
            prompt: 'Best AEO tool?',
            platforms: ['Perplexity'],
            status: 'Mentioned',
            evidence: 'Cited brandradar.dev',
          },
        ],
        competitors: [],
        recommendations: ['Add FAQPage schema'],
      },
      result: null,
    });

    expect(md).toContain('# BrandRadar Report: BrandRadar');
    expect(md).toContain('**Overall Score:** 88/100 (Dominant)');
    expect(md).toContain('**Perplexity:** 90%');
    expect(md).toContain('1. Add FAQPage schema');
  });
});
