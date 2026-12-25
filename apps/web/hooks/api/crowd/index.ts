import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTRPC } from "~/trpc/client";

export const useCrowdPulse = (matchId: string) => {
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.crowd.pulse.queryOptions({ matchId }),
    enabled: Boolean(matchId),
    refetchInterval: 5000,
  });
  return {
    pulse: query.data,
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useSeedDemoCrowd = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const mutation = useMutation(
    trpc.crowd.seedDemo.mutationOptions({
      onSuccess: async (result) => {
        queryClient.setQueryData(
          trpc.crowd.pulse.queryKey({ matchId: result.matchId }),
          result.pulse,
        );
        await Promise.all([
          queryClient.invalidateQueries(trpc.crowd.pathFilter()),
          queryClient.invalidateQueries(trpc.chat.pathFilter()),
        ]);
      },
    }),
  );
  return {
    seedDemoCrowd: mutation.mutateAsync,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};

export const useReactToMatch = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const mutation = useMutation(
    trpc.crowd.react.mutationOptions({
      onSuccess: (pulse, variables) => {
        queryClient.setQueryData(trpc.crowd.pulse.queryKey({ matchId: variables.matchId }), pulse);
      },
      onSettled: async () => {
        await queryClient.invalidateQueries(trpc.crowd.pathFilter());
      },
    }),
  );
  return {
    reactToMatch: mutation.mutateAsync,
    resetError: mutation.reset,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};
