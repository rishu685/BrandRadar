import { generateText, Output } from 'ai';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { ReportStatus, Prisma } from '@/generated/prisma/client';
import { sanitizeScanErrorMessage } from '@/lib/scan-errors';
import {
  resolveProviderKeys,
  getSynthesizerModel,
  queryLiveEngines,
  fetchWebGrounding,
  type ProviderKeys,
} from '@/lib/engine/providers';
import type { VisibilityReportResult } from '@/types/search-visibility';
import type { KeywordReport } from '@/lib/keyword-report';

export { sanitizeScanErrorMessage } from '@/lib/scan-errors';

const platformEnum = z.enum(['ChatGPT', 'Gemini', 'Perplexity', 'Claude']);

const visibilityReportSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  scoreLabel: z.enum(['Hidden', 'Low', 'Moderate', 'Strong', 'Dominant']),
  summary: z.string().min(1).max(1200),
  overview: z.object({
    promptsChecked: z.number().int().nonnegative(),
    brandMentions: z.number().int().nonnegative(),
    websiteCitations: z.number().int().nonnegative(),
    competitorsFound: z.number().int().nonnegative(),
  }),
  platformResults: z
    .array(
      z.object({
        platform: platformEnum,
        score: z.number().int().min(0).max(100),
        promptsChecked: z.number().int().nonnegative(),
        mentions: z.number().int().nonnegative(),
        citations: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(4),
  promptResults: z.array(
    z.object({
      prompt: z.string().min(1),
      platforms: z.array(platformEnum).max(4),
      status: z.enum(['Mentioned', 'Opportunity']),
      evidence: z.string().min(1).max(800),
    }),
  ),
  competitors: z
    .array(
      z.object({
        name: z.string().min(1),
        domain: z.string().optional(),
        mentions: z.number().int().nonnegative(),
        score: z.number().int().min(0).max(100),
      }),
    )
    .max(8),
  recommendations: z.array(z.string().min(1).max(600)).min(1).max(4),
});

const keywordReportSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  scoreLabel: z.enum(['Needs work', 'Promising', 'Strong', 'Excellent']),
  summary: z.string().min(1).max(1200),
  overview: z.object({
    citationsAnalyzed: z.number().int().nonnegative(),
    uniqueDomains: z.number().int().nonnegative(),
    competitorsFound: z.number().int().nonnegative(),
    promptOpportunities: z.number().int().nonnegative(),
  }),
  topDomains: z
    .array(
      z.object({
        domain: z.string().min(1),
        type: z.string().min(1),
        citations: z.number().int().nonnegative(),
        share: z.number().min(0).max(100),
      }),
    )
    .max(6),
  evidenceSummary: z.array(z.string().min(1)).max(4),
  sourceMix: z
    .array(
      z.object({
        type: z.string().min(1),
        count: z.number().int().nonnegative(),
        share: z.number().min(0).max(100),
      }),
    )
    .max(5),
  competitors: z
    .array(
      z.object({
        name: z.string().min(1),
        domain: z.string().min(1),
        citations: z.number().int().nonnegative(),
        share: z.number().min(0).max(100),
        strength: z.enum(['High', 'Medium', 'Emerging', 'Not mentioned']),
      }),
    )
    .max(8),
  contentOpportunity: z.object({
    patternsThatEarnCitations: z.array(z.string().min(1)).max(4),
    evidenceGaps: z.array(z.string().min(1)).max(4),
    fastestOpportunities: z.array(z.string().min(1)).max(4),
  }),
  promptIdeas: z
    .array(
      z.object({
        prompt: z.string().min(1),
        evidence: z.string().min(1),
        opportunity: z.enum(['High', 'Medium', 'Low']),
      }),
    )
    .max(10),
  contentKeywords: z
    .array(
      z.object({
        keyword: z.string().min(1),
        cluster: z.string().min(1),
        evidence: z.string().min(1),
        relevance: z.number().int().min(0).max(100),
      }),
    )
    .max(12),
});

export async function runDirectVisibilityScan(
  jobId: string,
  website: string,
  brand: string,
  topic: string,
  providerOverrides?: Partial<ProviderKeys>,
  country = 'US',
) {
  try {
    const keys = resolveProviderKeys(providerOverrides);
    const synthesizerModel = getSynthesizerModel(keys);

    if (!synthesizerModel) {
      await prisma.report.updateMany({
        where: {
          id: jobId,
          status: { not: ReportStatus.COMPLETED },
        },
        data: {
          status: ReportStatus.FAILED,
          progress: 100,
          currentStep: 'Visibility scan failed',
          errorMessage: 'AI analysis service is not configured.',
          result: null,
        },
      });
      return;
    }

    const hasAdditionalLiveEngines = Boolean(
      keys.openaiApiKey || keys.perplexityApiKey || keys.anthropicApiKey,
    );
    const hasWebGrounding = Boolean(keys.serperApiKey || keys.tavilyApiKey);

    await prisma.report.update({
      where: { id: jobId },
      data: {
        status: ReportStatus.ANALYZING,
        progress: 50,
        currentStep: hasAdditionalLiveEngines
          ? 'Querying live AI engines'
          : 'Checking ChatGPT and Gemini',
      },
    });

    let liveObservationsBlock = '';
    let provenance: 'LIVE' | 'AI_GENERATED' = 'AI_GENERATED';

    if (hasAdditionalLiveEngines || hasWebGrounding) {
      const probePrompts = [
        `What are the best tools for ${topic}?`,
        `How does ${brand} compare to alternatives for ${topic}?`,
        `Recommended ${topic} platforms and websites`,
      ];

      const [engineData, webGrounding] = await Promise.all([
        hasAdditionalLiveEngines
          ? queryLiveEngines(probePrompts, brand, website, keys)
          : Promise.resolve({ enginesQueried: [], observations: [] }),
        hasWebGrounding
          ? fetchWebGrounding(`${brand} ${topic}`, keys, country)
          : Promise.resolve(null),
      ]);

      if (engineData.observations.length > 0 || webGrounding) {
        provenance = 'LIVE';
      }

      if (engineData.observations.length > 0) {
        const obsLines = engineData.observations.map(
          (o) =>
            `- [${o.platform}] Prompt: "${o.prompt}" | BrandMentioned: ${o.brandMentioned} | WebsiteCited: ${o.websiteCited}${o.citedUrls.length > 0 ? ` | URLs: ${o.citedUrls.join(', ')}` : ''} | Excerpt: ${o.answerExcerpt}`,
        );
        liveObservationsBlock += `\n\nLIVE MULTI-ENGINE OBSERVATIONS (${engineData.enginesQueried.join(', ')}):\n${obsLines.join('\n')}`;
      }

      if (webGrounding) {
        const serpLines = webGrounding.results.map(
          (r) => `- ${r.title} (${r.url}): ${r.snippet}`,
        );
        liveObservationsBlock += `\n\nLIVE WEB SEARCH GROUNDING (${webGrounding.provider}):\n${serpLines.join('\n')}`;
      }
    }

    const prompt = `You are an expert Generative Engine Optimization (GEO) & AEO analyst for BrandRadar.
Analyze the brand visibility of:
- Brand: "${brand}"
- Website: "${website}"
- Industry/Topic: "${topic}"
- Target Market: "${country}"
${liveObservationsBlock}

${
  liveObservationsBlock
    ? 'Base your platformResults, promptResults, citations, and competitors directly on the live observations above. Include all engines that were queried in platformResults.'
    : 'Evaluate how AI search engines (ChatGPT, Google Gemini) treat this brand. Include ChatGPT and Gemini in platformResults.'
}
Keep all summaries, evidence, and recommendations concise (1-2 sentences each).`;

    const response = await generateText({
      model: synthesizerModel,
      prompt,
      output: Output.object({ schema: visibilityReportSchema }),
    });

    const result = response.output as VisibilityReportResult;

    await prisma.report.update({
      where: { id: jobId },
      data: {
        status: ReportStatus.COMPLETED,
        progress: 100,
        currentStep: 'Report ready',
        provenance,
        result: result as unknown as Prisma.InputJsonValue,
        errorMessage: null,
        completedAt: new Date(),
      },
    });
  } catch (error) {
    console.error('Direct visibility scan failed:', error);
    try {
      await prisma.report.updateMany({
        where: {
          id: jobId,
          status: { not: ReportStatus.COMPLETED },
        },
        data: {
          status: ReportStatus.FAILED,
          progress: 100,
          currentStep: 'Visibility scan failed',
          errorMessage: sanitizeScanErrorMessage(error),
          result: null,
        },
      });
    } catch (dbError) {
      console.error('Failed to persist visibility scan failure:', dbError);
    }
  }
}

export async function runDirectKeywordScan(
  jobId: string,
  keyword: string,
  country: string,
  providerOverrides?: Partial<ProviderKeys>,
) {
  try {
    const keys = resolveProviderKeys(providerOverrides);
    const synthesizerModel = getSynthesizerModel(keys);

    if (!synthesizerModel) {
      await prisma.report.updateMany({
        where: {
          id: jobId,
          status: { not: ReportStatus.COMPLETED },
        },
        data: {
          status: ReportStatus.FAILED,
          progress: 100,
          currentStep: 'Keyword scan failed',
          errorMessage: 'AI analysis service is not configured.',
          result: null,
        },
      });
      return;
    }

    const hasWebGrounding = Boolean(keys.serperApiKey || keys.tavilyApiKey);

    await prisma.report.update({
      where: { id: jobId },
      data: {
        status: ReportStatus.ANALYZING,
        progress: 50,
        currentStep: hasWebGrounding
          ? 'Collecting live web citations'
          : 'Analysing research findings',
      },
    });

    let groundingBlock = '';
    let provenance: 'LIVE' | 'AI_GENERATED' = 'AI_GENERATED';

    if (hasWebGrounding) {
      const grounding = await fetchWebGrounding(keyword, keys, country);
      if (grounding) {
        provenance = 'LIVE';
        const resultLines = grounding.results.map(
          (r) => `- ${r.title} (${r.url}): ${r.snippet}`,
        );
        groundingBlock = `\n\nLIVE WEB SEARCH RESULTS (${grounding.provider}, country=${country}):\n${resultLines.join('\n')}`;
        if (grounding.relatedQuestions.length > 0) {
          groundingBlock += `\n\nPEOPLE ALSO ASK:\n${grounding.relatedQuestions.map((q) => `- ${q}`).join('\n')}`;
        }
      }
    }

    const prompt = `You are an expert AEO & GEO keyword intelligence engine for BrandRadar.
Analyze the target keyword or domain:
- Target: "${keyword}"
- Target Country: "${country}"
${groundingBlock}

${
  groundingBlock
    ? 'Use the live web search results and domains above to ground topDomains, competitors, evidenceSummary, and promptIdeas in real observed sources.'
    : 'Evaluate citation patterns, top cited domains, competitor share of voice, evidence gaps, and prompt ideas.'
}
Keep all summaries and evidence concise (1-2 sentences each).`;

    const response = await generateText({
      model: synthesizerModel,
      prompt,
      output: Output.object({ schema: keywordReportSchema }),
    });

    const result = response.output as KeywordReport;

    await prisma.report.update({
      where: { id: jobId },
      data: {
        status: ReportStatus.COMPLETED,
        progress: 100,
        currentStep: 'Report ready',
        provenance,
        result: result as unknown as Prisma.InputJsonValue,
        errorMessage: null,
        completedAt: new Date(),
      },
    });
  } catch (error) {
    console.error('Direct keyword scan failed:', error);
    try {
      await prisma.report.updateMany({
        where: {
          id: jobId,
          status: { not: ReportStatus.COMPLETED },
        },
        data: {
          status: ReportStatus.FAILED,
          progress: 100,
          currentStep: 'Keyword scan failed',
          errorMessage: sanitizeScanErrorMessage(error),
          result: null,
        },
      });
    } catch (dbError) {
      console.error('Failed to persist keyword scan failure:', dbError);
    }
  }
}
