import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { nutritionApi } from '../../api/nutrition';
import { useSetWater } from '../nutrition/useNutrition';

const HANDLED_KEY = 'mk_drink_handled';

/** "+1 glass" pressed on a water notification. The phone may report one press twice. */
export function useDrinkFromReminder(today: string) {
  const queryClient = useQueryClient();
  const { mutate } = useSetWater();
  return useCallback(
    async (pressId: string, date: string | undefined) => {
      // Yesterday's notification: a glass now belongs to another day.
      if (date !== today) return;
      if ((await AsyncStorage.getItem(HANDLED_KEY)) === pressId) return;
      await AsyncStorage.setItem(HANDLED_KEY, pressId);
      const year = Number(today.slice(0, 4));
      const month = Number(today.slice(5, 7));
      // The fresh count: glasses may have been added on another device.
      const period = await queryClient.fetchQuery({
        queryKey: ['nutrition', year, month],
        queryFn: () => nutritionApi.getPeriod(year, month),
        staleTime: 0,
      });
      const glasses = period.water.find((row) => row.date === today)?.glasses ?? 0;
      mutate({ date: today, glasses: glasses + 1 });
    },
    [mutate, queryClient, today],
  );
}
