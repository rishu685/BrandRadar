'use client';

import { useState } from 'react';
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  Code2Icon,
  CopyIcon,
  CheckIcon,
  DownloadIcon,
  FileCodeIcon,
  ScanSearchIcon,
  SearchIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ExtractabilityAnalysis } from '@/lib/extractability';

export default function ExtractabilityPage() {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<ExtractabilityAnalysis | null>(null);
  const [copiedKey, setCopiedKey] = useState<'jsonld' | 'llms' | null>(null);

  async function handleAnalyze(targetUrl?: string) {
    const raw = (targetUrl ?? url).trim();
    if (!raw) return;

    const formatted = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setUrl(formatted);
    setIsLoading(true);

    try {
      const response = await fetch('/api/extractability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: formatted }),
      });
      const body = (await response.json().catch(() => null)) as
        | ExtractabilityAnalysis
        | { message?: string }
        | null;

      if (!response.ok || !body || !('score' in body)) {
        throw new Error(
          body && 'message' in body && body.message
            ? body.message
            : 'Failed to analyze URL extractability',
        );
      }

      setData(body);
      toast.success(`Audited ${new URL(body.targetUrl).hostname}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to analyze URL');
    } finally {
      setIsLoading(false);
    }
  }

  const copyText = async (text: string, key: 'jsonld' | 'llms') => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(key === 'jsonld' ? 'Copied JSON-LD snippet' : 'Copied llms.txt draft');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const downloadLlmsTxt = () => {
    if (!data?.generatedLlmsTxt) return;
    const blob = new Blob([data.generatedLlmsTxt], { type: 'text/plain' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'llms.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
    toast.success('Downloaded llms.txt');
  };

  return (
    <div className='mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-6 sm:px-8'>
      <div className='flex flex-col gap-2'>
        <div className='flex items-center gap-2'>
          <h1 className='text-3xl font-bold tracking-tight'>AI Extractability &amp; Schema Audit</h1>
          <Badge variant='outline' className='border-primary/30 text-primary'>
            Zero-Cost Diagnostic
          </Badge>
        </div>
        <p className='text-muted-foreground'>
          See what AI crawlers (GPTBot, PerplexityBot) actually read without JavaScript, audit JSON-LD schemas, and generate instant copy-paste fixes.
        </p>
      </div>

      <Card className='border-border bg-card shadow-sm'>
        <CardContent className='pt-6'>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAnalyze();
            }}
            className='flex flex-col gap-3 sm:flex-row'
          >
            <InputGroup className='flex-1 rounded-lg border bg-background px-3'>
              <InputGroupAddon>
                <SearchIcon className='size-4 text-muted-foreground' />
              </InputGroupAddon>
              <InputGroupInput
                placeholder='Enter page URL (e.g. stripe.com or https://brandradar.dev)'
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={isLoading}
              />
            </InputGroup>
            <Button type='submit' disabled={isLoading || !url.trim()} className='sm:w-auto'>
              <ScanSearchIcon className='mr-2 size-4' />
              {isLoading ? 'Analyzing…' : 'Audit Page'}
            </Button>
          </form>

          <div className='mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
            <span>Try:</span>
            {['https://brandradar.dev', 'https://linear.app', 'https://supabase.com'].map((sample) => (
              <button
                key={sample}
                type='button'
                onClick={() => void handleAnalyze(sample)}
                className='rounded-md border bg-muted/60 px-2 py-0.5 font-medium text-foreground hover:bg-accent'
              >
                {sample.replace('https://', '')}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {data && (
        <div className='space-y-6'>
          <div className='grid gap-4 sm:grid-cols-4'>
            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>AI Readiness Score</CardDescription>
                <CardTitle className='text-3xl font-black text-primary'>
                  {data.score}/100
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge variant='secondary'>{data.scoreLabel}</Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>SSR Word Count</CardDescription>
                <CardTitle className='text-3xl font-bold'>{data.wordCount}</CardTitle>
              </CardHeader>
              <CardContent className='text-xs text-muted-foreground'>
                {data.isLikelySpaShell ? 'Client-side SPA shell risk' : 'Readable without JS'}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>JSON-LD Schemas</CardDescription>
                <CardTitle className='text-3xl font-bold'>
                  {data.schema.foundTypes.length}
                </CardTitle>
              </CardHeader>
              <CardContent className='truncate text-xs text-muted-foreground'>
                {data.schema.foundTypes.length > 0
                  ? data.schema.foundTypes.join(', ')
                  : 'None detected'}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='pb-2'>
                <CardDescription>Headings</CardDescription>
                <CardTitle className='text-3xl font-bold'>
                  {data.h1Count} / {data.h2Count}
                </CardTitle>
              </CardHeader>
              <CardContent className='text-xs text-muted-foreground'>H1 / H2 tags</CardContent>
            </Card>
          </div>

          <div className='grid gap-6 md:grid-cols-2'>
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2 text-base'>
                  <CheckCircle2Icon className='size-4 text-emerald-500' />
                  Passed Checks ({data.passedChecks.length})
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-2 text-sm'>
                {data.passedChecks.length > 0 ? (
                  data.passedChecks.map((item) => (
                    <div key={item} className='flex items-start gap-2'>
                      <CheckCircle2Icon className='mt-0.5 size-4 shrink-0 text-emerald-500' />
                      <span>{item}</span>
                    </div>
                  ))
                ) : (
                  <p className='text-muted-foreground'>No checks passed yet.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2 text-base'>
                  <AlertTriangleIcon className='size-4 text-amber-500' />
                  Actionable Fixes ({data.warnings.length})
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-2 text-sm'>
                {data.warnings.length > 0 ? (
                  data.warnings.map((item) => (
                    <div key={item} className='flex items-start gap-2'>
                      <AlertTriangleIcon className='mt-0.5 size-4 shrink-0 text-amber-500' />
                      <span>{item}</span>
                    </div>
                  ))
                ) : (
                  <p className='text-emerald-600 dark:text-emerald-400'>
                    All extractability &amp; schema checks passed!
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className='text-base'>What AI Crawlers See &amp; Instant Fixes</CardTitle>
              <CardDescription>
                Copy generated JSON-LD or /llms.txt directly into your site, or inspect the raw extracted text.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue='jsonld'>
                <TabsList>
                  <TabsTrigger value='jsonld'>
                    <Code2Icon className='mr-1.5 size-3.5' />
                    Generated JSON-LD
                  </TabsTrigger>
                  <TabsTrigger value='llms'>
                    <FileCodeIcon className='mr-1.5 size-3.5' />
                    Auto /llms.txt
                  </TabsTrigger>
                  <TabsTrigger value='preview'>Raw Crawler Text</TabsTrigger>
                </TabsList>

                <TabsContent value='jsonld' className='mt-4 space-y-3'>
                  <div className='flex justify-end'>
                    <Button
                      size='sm'
                      variant='outline'
                      onClick={() =>
                        void copyText(
                          `<script type="application/ld+json">\n${data.generatedJsonLd}\n</script>`,
                          'jsonld',
                        )
                      }
                    >
                      {copiedKey === 'jsonld' ? (
                        <CheckIcon className='mr-1.5 size-3.5' />
                      ) : (
                        <CopyIcon className='mr-1.5 size-3.5' />
                      )}
                      Copy &lt;script&gt; Tag
                    </Button>
                  </div>
                  <pre className='max-h-72 overflow-auto rounded-lg border bg-muted/40 p-4 text-xs'>
                    {`<script type="application/ld+json">\n${data.generatedJsonLd}\n</script>`}
                  </pre>
                </TabsContent>

                <TabsContent value='llms' className='mt-4 space-y-3'>
                  <div className='flex justify-end gap-2'>
                    <Button
                      size='sm'
                      variant='outline'
                      onClick={() => void copyText(data.generatedLlmsTxt, 'llms')}
                    >
                      {copiedKey === 'llms' ? (
                        <CheckIcon className='mr-1.5 size-3.5' />
                      ) : (
                        <CopyIcon className='mr-1.5 size-3.5' />
                      )}
                      Copy
                    </Button>
                    <Button size='sm' onClick={downloadLlmsTxt}>
                      <DownloadIcon className='mr-1.5 size-3.5' />
                      Download llms.txt
                    </Button>
                  </div>
                  <pre className='max-h-72 overflow-auto rounded-lg border bg-muted/40 p-4 text-xs'>
                    {data.generatedLlmsTxt}
                  </pre>
                </TabsContent>

                <TabsContent value='preview' className='mt-4'>
                  <pre className='max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-4 text-xs text-muted-foreground'>
                    {data.extractedTextPreview || '(No visible text extracted without JavaScript)'}
                  </pre>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
