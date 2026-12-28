import type { Request, Response } from 'express';
import { runReminderJob } from '@/jobs/reminderJob.js';
import { pruneAdminAudit } from '@/services/audit.service.js';
import { pruneCleanups } from '@/services/cleanup.service.js';

export class CronController {
  async runReminders(_req: Request, res: Response): Promise<void> {
    const result = await runReminderJob();
    // Housekeeping on the same hourly tick: drop audit events past the retention window.
    const auditPruned = await pruneAdminAudit();
    const cleanupsPruned = await pruneCleanups();
    res.status(200).json({
      ok: true,
      job: 'reminders',
      result,
      auditPruned,
      cleanupsPruned,
      timestamp: new Date().toISOString(),
    });
  }
}

export const cronController = new CronController();
