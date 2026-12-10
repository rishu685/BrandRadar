import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createPerplexity } from '@ai-sdk/perplexity';
import { createAnthropic } from '@ai-sdk/anthropic';
import { generateText, type LanguageModel } from 'ai';
import { z } from 'zod';
import type { AIPlatform } from '@/types/search-visibility';

export const byokKeysSchema = z
  .object({
    googleApiKey: z.string().trim().max(256).optional(),
    openaiApiKey: z.string().trim().max(256).optional(),
    perplexityApiKey: z.string().trim().max(256).optional(),
    anthropicApiKey: z.string().trim().max(256).optional(),
    serperApiKey: z.string().trim().max(256).optional(),
    tavilyApiKey: z.string().trim().max(256).optional(),
  })
  .optional();

export type ProviderKeys = {
  googleApiKey?: string;
  openaiApiKey?: string;
  perplexityApiKey?: string;
  anthropicApiKey?: string;
  aiGatewayApiKey?: string;
  serperApiKey?: string;
  tavilyApiKey?: string;
};

export function isConfiguredKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== 'your_google_gemini_api_key' &&
    trimmed !== 'your_bright_data_api_token' &&
    !trimmed.includes('replace')
  );
}

/**
 * Resolves effective provider keys by preferring explicit per-request BYOK
 * overrides (if non-empty) and falling back to server environment variables.
 */
export function resolveProviderKeys(overrides?: Partial<ProviderKeys>): ProviderKeys {
  const pick = (override?: string, envVal?: string) =>
    isConfiguredKey(override) ? override.trim() : isConfiguredKey(envVal) ? envVal.trim() : undefined;

  return {
    googleApiKey: pick(overrides?.googleApiKey, process.env.GOOGLE_GENERATIVE_AI_API_KEY),
    openaiApiKey: pick(overrides?.openaiApiKey, process.env.OPENAI_API_KEY),
    perplexityApiKey: pick(overrides?.perplexityApiKey, process.env.PERPLEXITY_API_KEY),
    anthropicApiKey: pick(overrides?.anthropicApiKey, process.env.ANTHROPIC_API_KEY),
    aiGatewayApiKey: pick(overrides?.aiGatewayApiKey, process.env.AI_GATEWAY_API_KEY),
    serperApiKey: pick(overrides?.serperApiKey, process.env.SERPER_API_KEY),
    tavilyApiKey: pick(overrides?.tavilyApiKey, process.env.TAVILY_API_KEY),
  };
}

export function getActiveEngineList(keys: ProviderKeys): AIPlatform[] {
  const engines: AIPlatform[] = [];
  if (keys.openaiApiKey) engines.push('ChatGPT');
  if (keys.googleApiKey) engines.push('Gemini');
  if (keys.perplexityApiKey) engines.push('Perplexity');
  if (keys.anthropicApiKey) engines.push('Claude');
  return engines;
}

/**
 * Selects the best available structured-output synthesizer model.
 */
export function getSynthesizerModel(keys: ProviderKeys): LanguageModel | null {
  if (keys.googleApiKey) {
    return createGoogleGenerativeAI({ apiKey: keys.googleApiKey })('gemini-2.5-flash') as unknown as LanguageModel;
  }
  if (keys.openaiApiKey) {
    return createOpenAI({ apiKey: keys.openaiApiKey })('gpt-4o-mini') as unknown as LanguageModel;
  }
  if (keys.anthropicApiKey) {
    return createAnthropic({ apiKey: keys.anthropicApiKey })('claude-3-5-haiku-latest') as unknown as LanguageModel;
  }
  if (keys.perplexityApiKey) {
    return createPerplexity({ apiKey: keys.perplexityApiKey })('sonar') as unknown as LanguageModel;
  }
  if (keys.aiGatewayApiKey) {
    return 'google/gemini-2.5-flash' as unknown as LanguageModel;
  }
  return null;
}

export type WebGroundingResult = {
  provider: 'Serper' | 'Tavily';
  results: Array<{
    title: string;
    url: string;
    snippet: string;
  }>;
  relatedQuestions: string[];
};

/**
 * Fetches live web search results from Serper.dev or Tavily to ground
 * keyword research and visibility scans in real URLs and rankings.
 */
export async function fetchWebGrounding(
  query: string,
  keys: ProviderKeys,
  country = 'US',
): Promise<WebGroundingResult | null> {
  if (keys.serperApiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'X-API-KEY': keys.serperApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q: query, gl: country.toLowerCase(), num: 8 }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            organic?: Array<{ title?: string; link?: string; snippet?: string }>;
            peopleAlsoAsk?: Array<{ question?: string }>;
          };
          const results = (data.organic ?? [])
            .filter((r) => r.link && r.title)
            .slice(0, 8)
            .map((r) => ({
              title: r.title ?? '',
              url: r.link ?? '',
              snippet: r.snippet ?? '',
            }));
          const relatedQuestions = (data.peopleAlsoAsk ?? [])
            .map((q) => q.question)
            .filter((q): q is string => Boolean(q))
            .slice(0, 5);
          if (results.length > 0) {
            return { provider: 'Serper', results, relatedQuestions };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fall through to Tavily or ungrounded mode
    }
  }

  if (keys.tavilyApiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: keys.tavilyApiKey,
            query,
            search_depth: 'basic',
            max_results: 8,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{ title?: string; url?: string; content?: string }>;
          };
          const results = (data.results ?? [])
            .filter((r) => r.url && r.title)
            .slice(0, 8)
            .map((r) => ({
              title: r.title ?? '',
              url: r.url ?? '',
              snippet: (r.content ?? '').slice(0, 300),
            }));
          if (results.length > 0) {
            return { provider: 'Tavily', results, relatedQuestions: [] };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fall back cleanly
    }
  }

  return null;
}

export type LiveEngineObservation = {
  platform: AIPlatform;
  prompt: string;
  answerExcerpt: string;
  brandMentioned: boolean;
  websiteCited: boolean;
  citedUrls: string[];
};

/**
 * Queries all configured live AI engines in parallel across a set of prompts
 * and checks whether the target brand and website appear in each response.
 */
export async function queryLiveEngines(
  prompts: string[],
  brand: string,
  website: string,
  keys: ProviderKeys,
): Promise<{
  enginesQueried: AIPlatform[];
  observations: LiveEngineObservation[];
}> {
  const models: Array<{ platform: AIPlatform; model: LanguageModel }> = [];

  if (keys.openaiApiKey) {
    models.push({
      platform: 'ChatGPT',
      model: createOpenAI({ apiKey: keys.openaiApiKey })('gpt-4o-mini') as unknown as LanguageModel,
    });
  }
  if (keys.googleApiKey) {
    models.push({
      platform: 'Gemini',
      model: createGoogleGenerativeAI({ apiKey: keys.googleApiKey })('gemini-2.5-flash') as unknown as LanguageModel,
    });
  }
  if (keys.perplexityApiKey) {
    models.push({
      platform: 'Perplexity',
      model: createPerplexity({ apiKey: keys.perplexityApiKey })('sonar') as unknown as LanguageModel,
    });
  }
  if (keys.anthropicApiKey) {
    models.push({
      platform: 'Claude',
      model: createAnthropic({ apiKey: keys.anthropicApiKey })('claude-3-5-haiku-latest') as unknown as LanguageModel,
    });
  }

  if (models.length === 0) {
    return { enginesQueried: [], observations: [] };
  }

  let websiteHost = '';
  try {
    websiteHost = new URL(website).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    websiteHost = website.toLowerCase();
  }
  const brandLower = brand.trim().toLowerCase();

  const tasks = models.flatMap(({ platform, model }) =>
    prompts.map(async (prompt): Promise<LiveEngineObservation | null> => {
      try {
        const res = await generateText({
          model,
          prompt: `${prompt}\n\nProvide a concise, objective answer naming specific tools/brands and relevant source domains.`,
        });
        const text = res.text ?? '';
        const textLower = text.toLowerCase();
        const sources = (res as { sources?: Array<{ url?: string }> }).sources ?? [];
        const citedUrls = sources
          .map((s) => s.url)
          .filter((u): u is string => Boolean(u));

        const brandMentioned = brandLower.length > 0 && textLower.includes(brandLower);
        const websiteCited =
          (websiteHost.length > 0 && textLower.includes(websiteHost)) ||
          citedUrls.some((u) => u.toLowerCase().includes(websiteHost));

        return {
          platform,
          prompt,
          answerExcerpt: text.slice(0, 400),
          brandMentioned,
          websiteCited,
          citedUrls: citedUrls.slice(0, 5),
        };
      } catch {
        return null;
      }
    }),
  );

  const settled = await Promise.all(tasks);
  const observations = settled.filter((obs): obs is LiveEngineObservation => obs !== null);
  const enginesQueried = Array.from(new Set(observations.map((o) => o.platform)));

  return { enginesQueried, observations };
}
