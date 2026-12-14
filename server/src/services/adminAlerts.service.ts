import { NotificationType, UserPlan, UserRole, type PlanInterval } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import { logger } from '@/config/logger.js';

export type PurchaseSource = 'stripe' | 'app_store' | 'play_store';

const SOURCE_LABEL: Record<PurchaseSource, string> = {
  stripe: 'website (Stripe)',
  app_store: 'App Store',
  play_store: 'Google Play',
};

/**
 * Tells the team about a new subscription: an in-app notification for every admin account and
 * nobody else. Never throws: billing must not fail because a notification could not be written.
 */
export async function notifyAdminsOfPurchase(input: {
  userId: string;
  plan: UserPlan;
  interval: PlanInterval | null;
  source: PurchaseSource;
  trial?: boolean;
}): Promise<void> {
  try {
    if (input.plan === UserPlan.FREE) return;
    const [buyer, admins] = await Promise.all([
      prisma.user.findUnique({ where: { id: input.userId }, select: { name: true, email: true } }),
      prisma.user.findMany({ where: { role: UserRole.ADMIN }, select: { id: true } }),
    ]);
    if (!buyer || admins.length === 0) return;

    const planName = input.plan === UserPlan.PRO ? 'Pro' : 'Plus';
    const period = input.interval === 'YEAR' ? 'yearly' : input.interval === 'MONTH' ? 'monthly' : '';
    const title = input.trial ? `Free trial started: ${planName}` : `New subscriber: ${planName}`;
    const message = [
      `${buyer.name} (${buyer.email})`,
      [planName, period].filter(Boolean).join(' '),
      SOURCE_LABEL[input.source],
      input.trial ? 'first charge after the free days' : null,
    ]
      .filter(Boolean)
      .join(' · ');

    await prisma.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: NotificationType.SYSTEM,
        title,
        message,
      })),
    });
  } catch (error) {
    logger.warn('Admin purchase notification failed', { message: (error as Error).message });
  }
}
