import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  reminderDeviceApi,
  type ReminderDeviceState,
  type ReminderKind,
  type ReminderSchedule,
} from '../../api/reminderDevice';
import { getDeviceId } from './deviceId';
import { diaryIsScheduled } from './localReminders';

const KEY = ['reminder-device'];

/** The shared times and what is switched on on this phone. */
export function useReminderDevice(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const deviceId = await getDeviceId();
      const state = await reminderDeviceApi.get(deviceId);
      // Up to 1.2.x the diary reminder was one switch for the account: where it worked, it stays on.
      if (!state.device.known && state.elsewhere.diary && (await diaryIsScheduled())) {
        return reminderDeviceApi.update(deviceId, { diary: true });
      }
      return state;
    },
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** Shows the change at once and takes it back if the server refuses. */
function optimistic<T>(
  queryClient: QueryClient,
  apply: (state: ReminderDeviceState, change: T) => ReminderDeviceState,
) {
  return {
    // One after another: a quick second tap must not be overwritten by the first answer.
    scope: { id: 'reminder-device' },
    onMutate: async (change: T) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<ReminderDeviceState>(KEY);
      if (previous) queryClient.setQueryData(KEY, apply(previous, change));
      return { previous };
    },
    onError: (_error: unknown, _change: T, context?: { previous?: ReminderDeviceState }) => {
      if (context?.previous) queryClient.setQueryData(KEY, context.previous);
    },
    onSuccess: (state: ReminderDeviceState) => {
      // With another tap still waiting, its own answer brings the final state.
      const waiting = queryClient.isMutating({
        predicate: (mutation) => mutation.options.scope?.id === 'reminder-device',
      });
      if (waiting <= 1) queryClient.setQueryData(KEY, state);
    },
  };
}

/** Switches reminders on or off on this phone only; {} = "no, thanks" to the question. */
export function useSwitchReminders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (switches: Partial<Record<ReminderKind, boolean>>) =>
      reminderDeviceApi.update(await getDeviceId(), switches),
    ...optimistic<Partial<Record<ReminderKind, boolean>>>(queryClient, (state, switches) => ({
      ...state,
      device: { ...state.device, ...switches, known: true },
    })),
  });
}

/** Times are shared by all devices of the account. */
export function useSetReminderSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: Partial<ReminderSchedule>) =>
      reminderDeviceApi.updateSchedule(await getDeviceId(), change),
    ...optimistic<Partial<ReminderSchedule>>(queryClient, (state, change) => ({
      ...state,
      schedule: { ...state.schedule, ...change },
    })),
  });
}
