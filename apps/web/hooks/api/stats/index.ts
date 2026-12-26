import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/client";

export type StatsFormat = "all" | "test" | "odi" | "t20i" | "t20";
export type StatsSortBy = "runs" | "wickets" | "strikeRate" | "battingAverage" | "economy";

export function useSeries() {
  const trpc = useTRPC();
  return useQuery({
    ...trpc.stats.series.queryOptions(),
    staleTime: 60_000,
  });
}

export function usePlayerStats(options: {
  format?: StatsFormat;
  search?: string;
  sortBy?: StatsSortBy;
  limit?: number;
}) {
  const trpc = useTRPC();
  return useQuery({
    ...trpc.stats.players.queryOptions(options),
    staleTime: 60_000,
  });
}

export function useAdminSyncStatus(enabled = true) {
  const trpc = useTRPC();
  return useQuery({
    ...trpc.stats.syncStatus.queryOptions(),
    enabled,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export function useSyncCricsheet() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return useMutation(
    trpc.stats.syncCricsheet.mutationOptions({
      onSuccess: () => {
        void qc.invalidateQueries(trpc.stats.pathFilter());
        void qc.invalidateQueries(trpc.matches.pathFilter());
      },
    }),
  );
}

export function useSyncCricLive() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return useMutation(
    trpc.stats.syncCricLive.mutationOptions({
      onSuccess: () => {
        void qc.invalidateQueries(trpc.stats.pathFilter());
        void qc.invalidateQueries(trpc.matches.pathFilter());
      },
    }),
  );
}
