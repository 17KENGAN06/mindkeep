import { Linking, Platform, TurboModuleRegistry } from 'react-native';

/**
 * Where the phone's step count comes from:
 * - iPhone: the motion sensor (Core Motion via expo-sensors Pedometer). No HealthKit; keeps
 *   about 7 days of history; works in Expo Go.
 * - Android: Health Connect (react-native-health-connect), read-only steps permission. Needs a
 *   build with the native module (APK / store build) — Expo Go has none, so it reports
 *   "unavailable" there instead of crashing.
 */
export type StepSourceStatus = 'available' | 'unavailable' | 'needsProvider';
export type StepAccess = 'granted' | 'denied' | 'unavailable' | 'needsProvider';
export type DayRange = { date: string; start: Date; end: Date };

const READ_STEPS = { accessType: 'read', recordType: 'Steps' } as const;

type HealthConnectModule = typeof import('react-native-health-connect');
type PedometerModule = typeof import('expo-sensors').Pedometer;

let healthConnect: HealthConnectModule | null | undefined;
let healthConnectReady = false;

/** The Health Connect JS module, or null when the native side is missing (Expo Go, iOS). */
function loadHealthConnect(): HealthConnectModule | null {
  if (healthConnect !== undefined) return healthConnect;
  healthConnect = null;
  if (Platform.OS !== 'android') return null;
  // The library calls TurboModuleRegistry.getEnforcing on import, which throws without the
  // native module; check first so Expo Go keeps working.
  if (!TurboModuleRegistry.get('HealthConnect')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    healthConnect = require('react-native-health-connect') as HealthConnectModule;
  } catch {
    healthConnect = null;
  }
  return healthConnect;
}

function loadPedometer(): PedometerModule | null {
  if (Platform.OS !== 'ios') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-sensors') as typeof import('expo-sensors')).Pedometer;
  } catch {
    return null;
  }
}

async function readyHealthConnect(): Promise<HealthConnectModule | null> {
  const hc = loadHealthConnect();
  if (!hc) return null;
  if (!healthConnectReady) healthConnectReady = await hc.initialize();
  return healthConnectReady ? hc : null;
}

export async function getStepSourceStatus(): Promise<StepSourceStatus> {
  try {
    if (Platform.OS === 'ios') {
      const pedometer = loadPedometer();
      return pedometer && (await pedometer.isAvailableAsync()) ? 'available' : 'unavailable';
    }
    const hc = loadHealthConnect();
    if (!hc) return 'unavailable';
    const status = await hc.getSdkStatus();
    if (status === hc.SdkAvailabilityStatus.SDK_AVAILABLE) return 'available';
    if (status === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needsProvider';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Whether step access is already granted (never shows a prompt). */
export async function hasStepAccess(): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') {
      const pedometer = loadPedometer();
      return pedometer ? (await pedometer.getPermissionsAsync()).granted : false;
    }
    const hc = await readyHealthConnect();
    if (!hc) return false;
    const granted = await hc.getGrantedPermissions();
    return granted.some((p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
  } catch {
    return false;
  }
}

/** Shows the system prompt (iPhone motion / Health Connect steps) when needed. */
export async function requestStepAccess(): Promise<StepAccess> {
  const status = await getStepSourceStatus();
  if (status !== 'available') return status;
  try {
    if (Platform.OS === 'ios') {
      const pedometer = loadPedometer();
      if (!pedometer) return 'unavailable';
      const current = await pedometer.getPermissionsAsync();
      if (current.granted) return 'granted';
      if (!current.canAskAgain) return 'denied';
      return (await pedometer.requestPermissionsAsync()).granted ? 'granted' : 'denied';
    }
    const hc = await readyHealthConnect();
    if (!hc) return 'unavailable';
    if (await hasStepAccess()) return 'granted';
    const granted = await hc.requestPermission([READ_STEPS]);
    return granted.some((p) => 'recordType' in p && p.recordType === 'Steps') ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Steps per day range. Days the source cannot read (too old, no data) are left out. */
export async function readDaySteps(ranges: DayRange[]): Promise<Array<{ date: string; count: number }>> {
  const result: Array<{ date: string; count: number }> = [];
  if (Platform.OS === 'ios') {
    const pedometer = loadPedometer();
    if (!pedometer) return result;
    for (const range of ranges) {
      try {
        const { steps } = await pedometer.getStepCountAsync(range.start, range.end);
        result.push({ date: range.date, count: Math.max(0, Math.round(steps)) });
      } catch {
        // Core Motion keeps about 7 days; older ranges fail and are skipped.
      }
    }
    return result;
  }
  const hc = await readyHealthConnect();
  if (!hc) return result;
  for (const range of ranges) {
    try {
      // Aggregation removes duplicates when several apps (phone, watch) write steps.
      const total = await hc.aggregateRecord({
        recordType: 'Steps',
        timeRangeFilter: {
          operator: 'between',
          startTime: range.start.toISOString(),
          endTime: range.end.toISOString(),
        },
      });
      result.push({ date: range.date, count: Math.max(0, Math.round(total.COUNT_TOTAL ?? 0)) });
    } catch {
      // Without the history permission Health Connect reads 30 days back at most.
    }
  }
  return result;
}

/** Where the user can grant access again after saying no. */
export function openStepSettings(): void {
  if (Platform.OS === 'android') {
    const hc = loadHealthConnect();
    if (hc) {
      try {
        hc.openHealthConnectSettings();
        return;
      } catch {
        // fall through to the app settings
      }
    }
  }
  void Linking.openSettings();
}
