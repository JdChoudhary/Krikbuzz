import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTRPC } from "~/trpc/client";

export const useMatches = () => {
  const trpc = useTRPC();
  const query = useQuery({ ...trpc.matches.list.queryOptions(), refetchInterval: 10000 });
  return {
    matches: query.data ?? [],
    error: query.error,
    isError: query.isError,
    isFetching: query.isFetching,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useScoreboard = (matchId: string) => {
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.matches.getScoreboard.queryOptions({ matchId }),
    enabled: Boolean(matchId),
    staleTime: matchId.startsWith("sm-") ? 30000 : 0,
    refetchInterval: (query) =>
      query.state.data?.status === "completed" && matchId.startsWith("sm-")
        ? false
        : matchId.startsWith("sm-")
          ? 60000
          : 10000,
  });
  return {
    scoreboard: query.data,
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useBalls = (matchId: string, since?: number) => {
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.matches.getBalls.queryOptions({ matchId, since }),
    enabled: Boolean(matchId) && since !== undefined,
    staleTime: matchId.startsWith("sm-") ? 30000 : 0,
    refetchInterval: matchId.startsWith("sm-") ? false : 10000,
  });
  return {
    ready: !!query.data,
    balls: query.data?.balls ?? [],
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useSyncSportMonks = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const mutation = useMutation(
    trpc.matches.syncSportMonks.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.matches.pathFilter());
      },
    }),
  );
  return {
    syncSportMonks: mutation.mutateAsync,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};

export const useSimulateBall = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const mutation = useMutation(
    trpc.matches.simulate.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.matches.pathFilter());
      },
    }),
  );

  return {
    simulateBall: mutation.mutateAsync,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};

export { useMatchStream } from "./stream";
