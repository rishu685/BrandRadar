import { after } from 'next/server';

/**
 * Schedules a background task using Next.js `after()` so serverless runtimes
 * keep the execution context alive until the promise settles.
 * Falls back to un-awaited execution when invoked outside a Next.js request
 * scope (e.g. unit tests).
 */
export function scheduleBackgroundTask(task: () => Promise<void>): void {
  try {
    after(async () => {
      try {
        await task();
      } catch (error) {
        console.error('Background scan task failed:', error);
      }
    });
  } catch {
    void Promise.resolve(task()).catch((error) => {
      console.error('Background scan task failed:', error);
    });
  }
}
