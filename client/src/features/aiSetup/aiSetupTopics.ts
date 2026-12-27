import {
  BookOpen,
  Dumbbell,
  ListChecks,
  Repeat,
  Target,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';

/** What the AI helps with. Texts: `aiSetup.quick.topics.<id>` (label, example, gets). */
export const AI_TOPICS = [
  { id: 'training', Icon: Dumbbell },
  { id: 'menu', Icon: UtensilsCrossed },
  { id: 'study', Icon: BookOpen },
  { id: 'chores', Icon: ListChecks },
  { id: 'habit', Icon: Repeat },
  { id: 'goals', Icon: Target },
] as const satisfies ReadonlyArray<{ id: string; Icon: LucideIcon }>;

export type AiTopic = (typeof AI_TOPICS)[number]['id'];

/** The menu is made in Nutrition: this topic is a link there, not a text for the AI. */
export const MENU_PATH = '/nutrition#nutrition-plan';
