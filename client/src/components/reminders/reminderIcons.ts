import { BellRing, Droplet, Sunrise, Timer, type LucideIcon } from 'lucide-react';
import type { ReminderKind } from '@/api/reminderDevice';

export const REMINDER_ICONS: Record<ReminderKind, LucideIcon> = {
  water: Droplet,
  diary: BellRing,
  back: Sunrise,
  focus: Timer,
};
