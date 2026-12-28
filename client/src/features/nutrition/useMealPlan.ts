import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { nutritionApi } from '@/api/nutrition';
import type { MealPlanResponse } from '@/types/nutrition';

/** Under "nutrition", so a changed goal or weight refreshes what the menu is based on. */
const mealPlanKey = ['nutrition', 'meal-plan'] as const;

export function useMealPlan(enabled = true) {
  return useQuery({ queryKey: mealPlanKey, queryFn: () => nutritionApi.getMealPlan(), enabled });
}

function useStoreMealPlan() {
  const queryClient = useQueryClient();
  return (next: MealPlanResponse) => queryClient.setQueryData(mealPlanKey, next);
}

export function useBuildMealPlan() {
  const store = useStoreMealPlan();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: nutritionApi.buildMealPlan,
    onSuccess: store,
    // The goal or the weight may have been removed on another device.
    onError: () => void queryClient.invalidateQueries({ queryKey: mealPlanKey }),
  });
}

export function useSwapDish() {
  const store = useStoreMealPlan();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: nutritionApi.swapDish,
    onSuccess: store,
    // The menu may have been changed on another device.
    onError: () => void queryClient.invalidateQueries({ queryKey: mealPlanKey }),
  });
}

export function useRemoveMealPlan() {
  const store = useStoreMealPlan();
  return useMutation({ mutationFn: () => nutritionApi.removeMealPlan(), onSuccess: store });
}
