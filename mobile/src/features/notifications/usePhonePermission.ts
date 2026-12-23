import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getPermissionState, requestPermission, type PermissionState } from './localReminders';
import { rebuildReminders } from './useLocalReminders';

/** Whether the phone lets the app notify (null while unknown), and the system question. */
export function usePhonePermission() {
  const { t } = useTranslation();
  const [permission, setPermission] = useState<PermissionState | null>(null);

  // Re-check when coming back from the system settings.
  useEffect(() => {
    const check = () => void getPermissionState().then(setPermission);
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const ask = useCallback(async () => {
    const state = await requestPermission(t('notifications.push.channel'));
    setPermission(state);
    if (state === 'granted') rebuildReminders();
  }, [t]);

  return { permission, ask };
}
