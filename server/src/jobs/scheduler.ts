import cron from 'node-cron';
import { env } from '@/config/env.js';
import { logger } from '@/config/logger.js';
import { vapidDetails } from '@/config/webPush.js';
import { runFocusPushJob } from '@/jobs/focusPushJob.js';
import { runPushReminderJob } from '@/jobs/pushReminderJob.js';
import { runReminderJob } from '@/jobs/reminderJob.js';
import { pruneAdminAudit } from '@/services/audit.service.js';

let started = false;
let pushStarted = false;

/** Repeats a job, never starting it again while the last run is still busy. */
function every(ms: number, failure: string, job: () => Promise<unknown>): void {
  let running = false;
  setInterval(() => {
    if (running) return;
    running = true;
    job()
      .catch((error: unknown) => logger.error(failure, error))
      .finally(() => {
        running = false;
      });
  }, ms).unref();
}

/**
 * Browser reminders need minutes, not the hourly external cron, so the API process ticks itself.
 * Each reminder is claimed in the database first: several instances never send it twice.
 */
export function startPushReminders(): void {
  if (pushStarted || !env.DATABASE_URL) return;
  if (!vapidDetails()) {
    logger.info('Browser push reminders are off: VAPID keys are not set');
    return;
  }
  pushStarted = true;
  every(60_000, 'Push reminder job failed', runPushReminderJob);
  every(10_000, 'Focus push job failed', runFocusPushJob);
  logger.info('Browser push reminders started');
}

/**
 * Optional in-process scheduler for local/dev.
 * Production on Railway should prefer an external Cron hitting /api/internal/cron/reminders.
 */
export function startNodeCronScheduler(): void {
  if (!env.ENABLE_NODE_CRON) {
    return;
  }

  if (started) {
    return;
  }

  // Every hour at minute 0
  cron.schedule('0 * * * *', () => {
    void runReminderJob().catch((error: unknown) => {
      logger.error('Scheduled reminder job failed', error);
    });
    void pruneAdminAudit();
  });

  started = true;
  logger.info('node-cron scheduler started', { expression: '0 * * * *' });
}
