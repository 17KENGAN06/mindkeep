import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  reminderDeviceApi,
  type ReminderDeviceState,
  type ReminderKind,
  type ReminderSchedule,
} from '@/api/reminderDevice';
import { getDeviceId } from '@/features/reminders/localState';
import {
  askNotificationAccess,
  subscribeToPush,
  unsubscribeFromPush,
} from '@/features/reminders/push';

const KEY = ['reminder-device'];

export function useReminderDevice(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => reminderDeviceApi.get(getDeviceId()),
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
    onMutate: async (change: T) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<ReminderDeviceState>(KEY);
      if (previous) queryClient.setQueryData(KEY, apply(previous, change));
      return { previous };
    },
    onError: (_error: unknown, _change: T, context?: { previous?: ReminderDeviceState }) => {
      if (context?.previous) queryClient.setQueryData(KEY, context.previous);
    },
    onSuccess: (state: ReminderDeviceState) => queryClient.setQueryData(KEY, state),
  };
}

type Switches = Partial<Record<ReminderKind, boolean>>;
type SwitchRequest = { switches: Switches; access: Promise<unknown> | null };

const anyOn = ({ water, diary, back, focus }: ReminderDeviceState['device']) =>
  water || diary || Boolean(back) || focus;

/** Switches reminders on or off in this browser only. */
export function useSwitchReminders() {
  const queryClient = useQueryClient();
  const { mutate, isError } = useMutation({
    // One after another: a quick second tap must not be overwritten by the first answer.
    scope: { id: 'reminder-device' },
    mutationFn: async ({ switches, access }: SwitchRequest) => {
      let state = await reminderDeviceApi.update(getDeviceId(), { kind: 'web', ...switches });
      if (access) {
        // The switch is saved already; the push address follows once the person answered.
        void access.then(() => syncPush(queryClient, state));
      } else if (!anyOn(state.device) && state.device.push) {
        state = await reminderDeviceApi.update(getDeviceId(), { push: null });
        await unsubscribeFromPush();
      }
      return state;
    },
    ...optimistic<SwitchRequest>(queryClient, (state, { switches }) => ({
      ...state,
      device: {
        ...state.device,
        ...switches,
        // The timer's signal is not an answer to "remind here too?".
        known: state.device.known || !('focus' in switches),
      },
    })),
  });

  /** Call straight from the click: browsers show the permission question only then. */
  const switchReminders = (switches: Switches) =>
    mutate({
      switches,
      access: Object.values(switches).some(Boolean) ? askNotificationAccess() : null,
    });
  return { switchReminders, isError };
}

export function useSetReminderSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'reminder-device' },
    mutationFn: (change: Partial<ReminderSchedule>) =>
      reminderDeviceApi.updateSchedule(getDeviceId(), change),
    ...optimistic<Partial<ReminderSchedule>>(queryClient, (state, change) => ({
      ...state,
      schedule: { ...state.schedule, ...change },
    })),
  });
}

/** Gives the server this browser's current push address (it can change or appear later). */
export async function syncPush(
  queryClient: QueryClient,
  state: ReminderDeviceState,
): Promise<void> {
  if (!anyOn(state.device)) return;
  const push = await subscribeToPush(state.pushKey);
  if (!push && !state.device.push) return;
  try {
    const next = await reminderDeviceApi.update(getDeviceId(), { push });
    queryClient.setQueryData<ReminderDeviceState>(KEY, (current) =>
      current ? { ...current, device: { ...current.device, push: next.device.push } } : next,
    );
  } catch {
    // Tried again on the next visit.
  }
}
