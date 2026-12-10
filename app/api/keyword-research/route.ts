import { z } from 'zod';
import { NextResponse } from 'next/server';
import { tasks } from '@trigger.dev/sdk';
import { getSessionUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { ReportStatus } from '@/generated/prisma/client';
import type { keywordResearchTask } from '@/trigger/keyword-research';
import { runDirectKeywordScan } from '@/lib/engine/direct-scanner';
import { byokKeysSchema } from '@/lib/engine/providers';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';
import { scheduleBackgroundTask } from '@/lib/background';

export const maxDuration = 60;

const MAX_ACTIVE_SCANS = 25;

const keywordResearchInputSchema = z.object({
  keyword: z.string().trim().min(2).max(120),
  country: z
    .string()
    .trim()
    .transform((country) => country.toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{2}$/)),
  providerKeys: byokKeysSchema,
});

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    keyPrefix: 'keyword-research',
    limit: 10,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const user = await getSessionUser();

  const requestBody = await request.json().catch(() => null);
  const input = keywordResearchInputSchema.safeParse(requestBody);

  if (!input.success) {
    return NextResponse.json(
      {
        message: 'Enter a valid keyword and two-letter country code',
        errors: z.flattenError(input.error).fieldErrors,
      },
      { status: 400 },
    );
  }

  const activeScans = await prisma.report.count({
    where: {
      status: { in: [ReportStatus.PENDING, ReportStatus.COLLECTING, ReportStatus.ANALYZING] },
      createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
    },
  });
  if (activeScans >= MAX_ACTIVE_SCANS) {
    return NextResponse.json(
      { message: 'Too many scans currently in progress. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': '15' } },
    );
  }

  const report = await prisma.report.create({
    data: {
      userId: user?.id ?? null,
      type: 'KEYWORD',
      status: ReportStatus.PENDING,
      progress: 5,
      currentStep: 'Preparing keyword search',
      keyword: input.data.keyword,
      country: input.data.country,
    },
    select: {
      id: true,
      status: true,
      progress: true,
      currentStep: true,
    },
  });

  const canUseTrigger = Boolean(
    process.env.TRIGGER_SECRET_KEY && process.env.BRIGHT_DATA_API_TOKEN,
  );

  if (canUseTrigger) {
    try {
      const handle = await tasks.trigger<typeof keywordResearchTask>(
        'keyword-research',
        {
          jobId: report.id,
          keyword: input.data.keyword,
          country: input.data.country,
        },
        {
          tags: [`report:${report.id}`, user ? `user:${user.id}` : 'guest'],
        },
      );

      await prisma.report.update({
        where: { id: report.id },
        data: { triggerRunId: handle.id },
        select: { id: true },
      });

      return NextResponse.json(
        {
          jobId: report.id,
          runId: handle.id,
          publicAccessToken: handle.publicAccessToken,
          report: {
            status: report.status,
            progress: report.progress,
            currentStep: report.currentStep ?? 'Preparing keyword search',
          },
        },
        { status: 202 },
      );
    } catch (triggerError) {
      console.warn('Trigger.dev cloud dispatch bypassed, using Direct Scanner:', triggerError);
    }
  }

  // Direct scanner scheduled via Next.js after() for serverless durability
  scheduleBackgroundTask(() =>
    input.data.providerKeys
      ? runDirectKeywordScan(
          report.id,
          input.data.keyword,
          input.data.country,
          input.data.providerKeys,
        )
      : runDirectKeywordScan(report.id, input.data.keyword, input.data.country),
  );

  return NextResponse.json(
    {
      jobId: report.id,
      runId: report.id,
      publicAccessToken: '',
      report: {
        status: report.status,
        progress: report.progress,
        currentStep: report.currentStep ?? 'Preparing keyword search',
      },
    },
    { status: 202 },
  );
}
