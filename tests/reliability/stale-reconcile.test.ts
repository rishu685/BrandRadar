import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    report: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('@trigger.dev/sdk', () => ({
  runs: {
    retrieve: vi.fn(),
  },
}));

import prisma from '@/lib/prisma';
import { reconcileTerminalReport } from '@/lib/reports';

describe('Stale Direct Scan Recovery (lib/reports)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('leaves recent in-progress direct scans untouched', async () => {
    const recentReport = {
      id: 'report-recent',
      type: 'VISIBILITY' as const,
      status: 'COLLECTING' as const,
      triggerRunId: null,
      currentStep: 'Checking ChatGPT and Gemini responses',
      errorMessage: null,
      createdAt: new Date(Date.now() - 30_000),
    };

    const result = await reconcileTerminalReport(recentReport);
    expect(result.status).toBe('COLLECTING');
    expect(prisma.report.updateMany).not.toHaveBeenCalled();
  });

  it('marks stale direct scans (>10m) as FAILED using guarded updateMany', async () => {
    vi.mocked(prisma.report.updateMany).mockResolvedValue({ count: 1 } as never);

    const staleReport = {
      id: 'report-stale',
      type: 'KEYWORD' as const,
      status: 'ANALYZING' as const,
      triggerRunId: null,
      currentStep: 'Analyzing sources',
      errorMessage: null,
      createdAt: new Date(Date.now() - 15 * 60 * 1000),
    };

    const result = await reconcileTerminalReport(staleReport);
    expect(result.status).toBe('FAILED');
    expect(result.errorMessage).toContain('timed out');
    expect(prisma.report.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'report-stale',
          status: { in: ['PENDING', 'COLLECTING', 'ANALYZING'] },
        },
      }),
    );
  });
});
