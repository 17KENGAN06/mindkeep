import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  dailyTasksApi,
  type CreateDailyTaskPayload,
  type PlannedTask,
  type UpdateDailyTaskPayload,
} from '@/api/dailyTasks';
import type { DailyTask, DailyTaskPeriodParams } from '@/types/dailyTask';
import { touchPlanUsage } from '@/features/billing/planLimit';

const tasksKey = ['daily-tasks'] as const;
const updateTaskKey = ['daily-tasks', 'update'] as const;

/** The server stops the timer of a task that was ticked, split or deleted by hand. */
function refreshFocus(queryClient: QueryClient, id: string) {
  const cached = queryClient.getQueryData<{ focus: { taskId: string } | null }>(['focus']);
  if (cached?.focus?.taskId === id) void queryClient.invalidateQueries({ queryKey: ['focus'] });
}

/** Fields an open task saves by itself; the list and a reopened task show them at once. */
const TYPED_FIELDS = ['title', 'minutes', 'note', 'details', 'steps'] as const;

/** What a tick, a split part or typing does to the task — the same rules as the server. */
function changedTask(task: DailyTask, payload: UpdateDailyTaskPayload): DailyTask {
  const parts = Math.max(1, task.splitCount ?? 1);
  let { completed } = task;
  let splitDone = task.splitDone ?? 0;
  if (payload.splitDone !== undefined) {
    splitDone = Math.min(Math.max(0, payload.splitDone), parts);
    if (parts > 1) completed = splitDone >= parts;
  }
  if (payload.completed !== undefined) {
    completed = payload.completed;
    if (parts > 1) splitDone = completed ? parts : 0;
  }
  const typed = Object.fromEntries(
    TYPED_FIELDS.filter((field) => payload[field] !== undefined).map((field) => [field, payload[field]]),
  );
  return { ...task, ...typed, completed, splitDone };
}

/** Changes one task in a cached month / day response; anything else is returned untouched. */
function patchTask(old: unknown, id: string, change: (task: DailyTask) => DailyTask): unknown {
  if (!old || typeof old !== 'object' || !('tasks' in old)) return old;
  const data = old as { tasks: DailyTask[] };
  if (!Array.isArray(data.tasks) || !data.tasks.some((task) => task.id === id)) return old;
  return { ...data, tasks: data.tasks.map((task) => (task.id === id ? change(task) : task)) };
}

export function useDailyTasksPeriod(params: DailyTaskPeriodParams, enabled = true) {
  return useQuery({
    queryKey: [...tasksKey, 'period', params],
    queryFn: () => dailyTasksApi.getPeriod(params),
    enabled,
  });
}

export function useDailyTasksDay(date: string | null) {
  return useQuery({
    queryKey: [...tasksKey, 'day', date],
    queryFn: () => dailyTasksApi.getDay(date!),
    enabled: Boolean(date),
  });
}

export function useCreateDailyTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDailyTaskPayload) => dailyTasksApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tasksKey });
      touchPlanUsage(queryClient);
    },
  });
}

export function useBulkCreateDailyTasks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { date: string; tasks: { title: string; minutes: number }[] }) =>
      dailyTasksApi.bulkCreate(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tasksKey });
      touchPlanUsage(queryClient);
    },
  });
}

export function useBatchCreateDailyTasks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tasks: PlannedTask[]) => dailyTasksApi.batchCreate({ tasks }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tasksKey });
      touchPlanUsage(queryClient);
    },
  });
}

export function useCopyDailyTasks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { from: string; to: string[] }) => dailyTasksApi.copyDay(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tasksKey });
      touchPlanUsage(queryClient);
    },
  });
}

export function useUpdateDailyTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDailyTaskPayload }) =>
      dailyTasksApi.update(id, payload),
    mutationKey: updateTaskKey,
    // Saved one after another, so quick clicks on the same task reach the server in order.
    scope: { id: 'daily-task-update' },
    // Ticks, split parts and typed text show at once; the save runs in the background.
    onMutate: async ({ id, payload }) => {
      const tick = payload.completed !== undefined || payload.splitDone !== undefined;
      const typed = TYPED_FIELDS.some((field) => payload[field] !== undefined);
      if ((!tick && !typed) || payload.splitCount !== undefined) return undefined;
      await queryClient.cancelQueries({ queryKey: tasksKey });
      let before: Partial<DailyTask> | undefined;
      queryClient.setQueriesData({ queryKey: tasksKey }, (old: unknown) =>
        patchTask(old, id, (task) => {
          before ??= {
            ...(tick ? { completed: task.completed, splitDone: task.splitDone } : {}),
            ...Object.fromEntries(
              TYPED_FIELDS.filter((field) => payload[field] !== undefined).map((field) => [
                field,
                task[field],
              ]),
            ),
          };
          return changedTask(task, payload);
        }),
      );
      return { before };
    },
    onError: (_error, { id }, context) => {
      const before = context?.before;
      if (!before) return;
      queryClient.setQueriesData({ queryKey: tasksKey }, (old: unknown) =>
        patchTask(old, id, (task) => ({ ...task, ...before })),
      );
    },
    onSettled: (_data, _error, { id }) => {
      refreshFocus(queryClient, id);
      // Reload after the last pending save: an earlier reload would undo newer ticks on screen.
      if (queryClient.isMutating({ mutationKey: updateTaskKey }) > 1) return;
      void queryClient.invalidateQueries({ queryKey: tasksKey });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

/** "Make it a habit": the task leaves the planner, the habit appears in Habits (switched on if off). */
export function useTaskToHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, timesPerWeek }: { id: string; timesPerWeek: number }) =>
      dailyTasksApi.toHabit(id, timesPerWeek),
    // Tasks, habits, usage counters, the bell and the account's sections can all change.
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteDailyTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => dailyTasksApi.remove(id),
    onSuccess: (_data, id) => {
      refreshFocus(queryClient, id);
      void queryClient.invalidateQueries({ queryKey: tasksKey });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      touchPlanUsage(queryClient);
    },
  });
}
