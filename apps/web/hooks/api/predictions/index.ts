import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTRPC } from "~/trpc/client";

export const useLeaderboard = (matchId: string) => {
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.predictions.leaderboard.queryOptions({ matchId }),
    enabled: Boolean(matchId),
    refetchInterval: 2500,
  });
  return {
    leaderboard: query.data ?? [],
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useSubmitPrediction = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const mutation = useMutation(
    trpc.predictions.submit.mutationOptions({
      onSettled: async () => {
        await queryClient.invalidateQueries(trpc.predictions.pathFilter());
      },
    }),
  );

  return {
    submitPrediction: mutation.mutateAsync,
    resetError: mutation.reset,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};

export function useFanPerformance(matchId: string, enabled = true) {
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.predictions.performance.queryOptions({ matchId }),
    enabled: Boolean(matchId) && enabled,
    refetchInterval: 3000,
  });
  return {
    performance: query.data,
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

export function usePredictionWindow(matchId: string) {
  const trpc = useTRPC();
  return useQuery({
    ...trpc.predictions.window.queryOptions({ matchId }),
    refetchInterval: 2500,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
