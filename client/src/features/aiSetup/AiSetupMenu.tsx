import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { CalorieHelperDialog } from '@/features/nutrition/CalorieHelperDialog';
import { MealPlanContent } from '@/features/nutrition/MealPlan';
import type { useBuildMealPlan } from '@/features/nutrition/useMealPlan';
import {
  useNutritionPeriod,
  useNutritionSettings,
  useSetWeight,
  useUpdateNutritionSettings,
} from '@/features/nutrition/useNutrition';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { useAccountToday } from '@/features/time/useAccountToday';
import type { AppLanguage } from '@/i18n';
import type { AiSetupPeriod } from '@/types/aiSetup';

type AiSetupMenuProps = {
  language: AppLanguage;
  build: ReturnType<typeof useBuildMealPlan>;
  again: boolean;
  onAgainChange: (again: boolean) => void;
  initialPeriod: AiSetupPeriod;
  topics?: ReactNode;
  onBack: () => void;
  /** The calorie calculator is open above the window. */
  calculating: boolean;
  onCalculatingChange: (calculating: boolean) => void;
};

/** The menu topic of the AI helper: the menu window of Nutrition, without leaving the helper. */
export function AiSetupMenu({ calculating, onCalculatingChange, ...props }: AiSetupMenuProps) {
  const { t } = useTranslation();
  const { today, year, month } = useAccountToday();
  const settings = useNutritionSettings().data?.settings;
  const meals = useNutritionPeriod(year, month).data?.meals ?? [];
  const updateSettings = useUpdateNutritionSettings();
  const setWeight = useSetWeight();
  const [currentWeightKg, setCurrentWeightKg] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onApply = async (calories: number, targetWeightKg: number, weightKg: number) => {
    setError(null);
    try {
      await updateSettings.mutateAsync({ calorieGoal: calories, weightGoal: targetWeightKg });
      // No weight yet: the one just typed in is the current one.
      if (currentWeightKg === null) await setWeight.mutateAsync({ date: today, kg: weightKg });
    } catch (applyError) {
      setError(mutationErrorMessage(applyError, t));
    }
    onCalculatingChange(false);
  };

  return (
    <>
      {error ? (
        <div className="shrink-0 px-5 pt-4 sm:px-6">
          <ErrorMessage message={error} />
        </div>
      ) : null}
      <MealPlanContent
        {...props}
        selectedDate={today}
        today={today}
        dayMeals={meals.filter((meal) => meal.date === today)}
        macrosEnabled={settings?.macrosEnabled ?? false}
        onCalculate={(weightKg) => {
          setError(null);
          setCurrentWeightKg(weightKg);
          onCalculatingChange(true);
        }}
      />
      {settings ? (
        <CalorieHelperDialog
          open={calculating}
          settings={settings}
          currentWeightKg={currentWeightKg}
          applying={updateSettings.isPending || setWeight.isPending}
          onClose={() => onCalculatingChange(false)}
          onApply={(calories, targetWeightKg, weightKg) =>
            void onApply(calories, targetWeightKg, weightKg)
          }
        />
      ) : null}
    </>
  );
}
