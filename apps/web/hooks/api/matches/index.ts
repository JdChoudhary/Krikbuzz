import { useQuery } from "@tanstack/react-query";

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
    staleTime: 0,
    refetchInterval: 10000,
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
    staleTime: 0,
    refetchInterval: 10000,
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

export { useMatchStream } from "./stream";
