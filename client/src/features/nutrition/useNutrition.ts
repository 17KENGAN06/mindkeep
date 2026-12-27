import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  nutritionApi,
  type CalorieEstimatePayload,
  type CreateMealPayload,
  type UpdateMealPayload,
} from '@/api/nutrition';
import { useAuth } from '@/features/auth/useAuth';
import { markOfferMoment } from '@/features/reminders/offerMoment';
import { writeWaterMemory } from '@/features/reminders/localState';
import type { NutritionSettings } from '@/types/nutrition';

const nutritionKey = ['nutrition'] as const;

export function useNutritionPeriod(year: number, month: number, enabled = true) {
  return useQuery({
    queryKey: [...nutritionKey, year, month],
    queryFn: () => nutritionApi.getPeriod(year, month),
    enabled,
  });
}

export function useNutritionSettings(enabled = true) {
  return useQuery({
    queryKey: [...nutritionKey, 'settings'],
    queryFn: () => nutritionApi.getSettings(),
    enabled,
  });
}

export function useEstimateCalories() {
  return useMutation({
    mutationFn: (payload: CalorieEstimatePayload) => nutritionApi.estimateCalories(payload),
  });
}

export function useUpdateNutritionSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<NutritionSettings>) => nutritionApi.updateSettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}

export function useCreateMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMealPayload) => nutritionApi.createMeal(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}

export function useUpdateMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateMealPayload }) =>
      nutritionApi.updateMeal(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}

export function useDeleteMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => nutritionApi.removeMeal(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}

export function useSetWater() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: ({ date, glasses }: { date: string; glasses: number }) =>
      nutritionApi.setWater(date, glasses),
    onSuccess: (_data, { glasses }) => {
      if (glasses > 0) markOfferMoment('water');
      // A glass just now: the next water reminder may wait.
      if (user) writeWaterMemory(user.id, { loggedAt: Date.now() });
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}

export function useSetSteps() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, ...change }: { date: string; done?: boolean; extraSteps?: number }) =>
      nutritionApi.setSteps(date, change),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}

export function useSetWeight() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, kg }: { date: string; kg: number }) => nutritionApi.setWeight(date, kg),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: nutritionKey });
    },
  });
}
