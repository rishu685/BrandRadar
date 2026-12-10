import { NextResponse } from 'next/server';
import {
  resolveProviderKeys,
  getActiveEngineList,
} from '@/lib/engine/providers';

export async function GET() {
  const keys = resolveProviderKeys();
  const engines = getActiveEngineList(keys);

  return NextResponse.json(
    {
      engines,
      hasGoogle: Boolean(keys.googleApiKey),
      hasOpenAI: Boolean(keys.openaiApiKey),
      hasPerplexity: Boolean(keys.perplexityApiKey),
      hasAnthropic: Boolean(keys.anthropicApiKey),
      hasWebGrounding: Boolean(keys.serperApiKey || keys.tavilyApiKey),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
