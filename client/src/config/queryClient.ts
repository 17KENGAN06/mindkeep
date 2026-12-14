import { MutationCache, QueryClient } from '@tanstack/react-query';
import { offerTrialOnPlanLimit } from '@/features/billing/trialOffer';

export const queryClient = new QueryClient({
  // A Free limit hit anywhere in the app offers the paid trial (the dialog decides if it applies).
  mutationCache: new MutationCache({ onError: (error) => offerTrialOnPlanLimit(error) }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
