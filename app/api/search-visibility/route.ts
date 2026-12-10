import { z } from 'zod';
import { tasks } from '@trigger.dev/sdk';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { ReportStatus } from '@/generated/prisma/client';
import { visibilitySearchSchema } from '@/lib/search-visibility-schema';
import type { searchVisibilityTask } from '@/trigger/search-visibility';
import { runDirectVisibilityScan } from '@/lib/engine/direct-scanner';
import { byokKeysSchema } from '@/lib/engine/providers';
import { checkRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';
import { scheduleBackgroundTask } from '@/lib/background';
import { normalizeUrlInput } from '@/lib/url-utils';

export const maxDuration = 60;

const MAX_ACTIVE_SCANS = 25;

const searchVisibilityRequestSchema = visibilitySearchSchema.extend({
  providerKeys: byokKeysSchema,
});

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, {
    keyPrefix: 'search-visibility',
    limit: 10,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(rateLimit);
  }

  const user = await getSessionUser();

  const requestBody = await request.json().catch(() => null);
  const normalizedBody =
    requestBody && typeof requestBody === 'object' && 'website' in requestBody && typeof requestBody.website === 'string'
      ? { ...requestBody, website: normalizeUrlInput(requestBody.website) }
      : requestBody;
  const input = searchVisibilityRequestSchema.safeParse(normalizedBody);
  if (!input.success) {
    return NextResponse.json(
      {
        message: 'Enter a valid website, brand, and topic',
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
      type: 'VISIBILITY',
      status: ReportStatus.PENDING,
      progress: 5,
      currentStep: 'Preparing visibility scan',
      website: input.data.website,
      brand: input.data.brand,
      topic: input.data.topic,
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
      const handle = await tasks.trigger<typeof searchVisibilityTask>(
        'search-visibility',
        {
          jobId: report.id,
          website: input.data.website,
          brand: input.data.brand,
          topic: input.data.topic,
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
            currentStep: report.currentStep ?? 'Preparing visibility scan',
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
    input.data.providerKeys || input.data.country
      ? runDirectVisibilityScan(
          report.id,
          input.data.website,
          input.data.brand,
          input.data.topic,
          input.data.providerKeys,
          input.data.country,
        )
      : runDirectVisibilityScan(
          report.id,
          input.data.website,
          input.data.brand,
          input.data.topic,
        ),
  );

  return NextResponse.json(
    {
      jobId: report.id,
      runId: report.id,
      publicAccessToken: '',
      report: {
        status: report.status,
        progress: report.progress,
        currentStep: report.currentStep ?? 'Preparing visibility scan',
      },
    },
    { status: 202 },
  );
}
