import { apiClient } from './client';
import type {
  CalorieEstimate,
  CalorieEstimatePayload,
  CreateMealPayload,
  FoodScanEstimate,
  Meal,
  NutritionPeriodResponse,
  NutritionSettings,
  StepsDay,
  UpdateMealPayload,
  WaterDay,
  WeightDay,
} from '../types/nutrition';

export const nutritionApi = {
  getPeriod: (year: number, month: number) =>
    apiClient.get<NutritionPeriodResponse>(`/api/nutrition?year=${year}&month=${month}`),
  getSettings: () => apiClient.get<{ settings: NutritionSettings }>('/api/nutrition/settings'),
  updateSettings: (payload: Partial<NutritionSettings>) =>
    apiClient.patch<{ settings: NutritionSettings }>('/api/nutrition/settings', payload),
  estimateCalories: (payload: CalorieEstimatePayload) =>
    apiClient.post<{ estimate: CalorieEstimate }>('/api/nutrition/calorie-estimate', payload),
  scanFood: (payload: {
    note?: string;
    images?: Array<{ image: string; mimeType: 'image/jpeg' }>;
  }) => apiClient.post<FoodScanEstimate>('/api/nutrition/scan', payload, { timeoutMs: 50_000 }),
  createMeal: (payload: CreateMealPayload) =>
    apiClient.post<{ meal: Meal }>('/api/nutrition/meals', payload),
  updateMeal: (id: string, payload: UpdateMealPayload) =>
    apiClient.patch<{ meal: Meal }>(`/api/nutrition/meals/${id}`, payload),
  removeMeal: (id: string) => apiClient.delete<{ success: boolean }>(`/api/nutrition/meals/${id}`),
  setWater: (date: string, glasses: number) =>
    apiClient.put<{ water: WaterDay }>('/api/nutrition/water', { date, glasses }),
  setSteps: (date: string, change: { done?: boolean; extraSteps?: number }) =>
    apiClient.put<{ steps: StepsDay }>('/api/nutrition/steps', { date, ...change }),
  /** Phone step counts per account-zone day; the server keeps the larger count. */
  syncDeviceSteps: (days: Array<{ date: string; count: number }>) =>
    apiClient.put<{ steps: StepsDay[] }>('/api/nutrition/steps/device', { days }),
  setWeight: (date: string, kg: number) =>
    apiClient.put<{ weight: WeightDay }>('/api/nutrition/weight', { date, kg }),
};
