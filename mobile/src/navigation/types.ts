import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

/**
 * The "Sections" stack holds every section: the hub (MoreHome), tasks, review, nutrition,
 * notes, finance, account… Opened from the hub tiles, the dashboard or quick add.
 */
export type MoreStackParamList = {
  MoreHome: undefined;
  // Tasks
  /** open + at: quick add asks to open Import / Copy day once per timestamp. */
  /** date + taskId: open on that day and highlight the task (bell, notifications, reminders). */
  TasksHome: { open?: 'import' | 'copy'; date?: string; taskId?: string; at?: number } | undefined;
  MonthPlan: undefined;
  // Review
  ReviewInbox: undefined;
  ReviewCalendar: undefined;
  Materials: undefined;
  MaterialCreate: undefined;
  MaterialEdit: { id: string };
  MaterialDetail: { id: string };
  Categories: undefined;
  // Nutrition
  /** openScan: timestamp from quick add — opens the food scan once per value. */
  Fuel: { openScan?: number } | undefined;
  // Everything else
  Rhythm: undefined;
  Notes: undefined;
  /** Opened from a folder on the notes screen: the new note goes there unless changed. */
  NoteCreate: { folderId?: string } | undefined;
  NoteDetail: { id: string };
  NoteEdit: { id: string };
  Notifications: undefined;
  Finance: undefined;
  Contact: undefined;
  Account: undefined;
  Plans: undefined;
  Settings: undefined;
  Guide: undefined;
  Statistics: undefined;
  Admin: undefined;
  AdminUser: { id: string };
};

/** Former per-section stacks now live in the Sections stack; kept as aliases for screen props. */
export type TasksStackParamList = MoreStackParamList;
export type ReviewStackParamList = MoreStackParamList;

/** Bottom bar: Home (dashboard), Add (quick-add button, no screen), Sections (everything). */
export type AppTabParamList = {
  Today: undefined;
  Add: undefined;
  More: NavigatorScreenParams<MoreStackParamList>;
};
