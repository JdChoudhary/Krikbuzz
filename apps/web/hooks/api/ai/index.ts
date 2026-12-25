import { useMutation, useQuery } from "@tanstack/react-query";

import type { CommentaryLanguage } from "~/feature/match-centre/lib/commentary-languages";
import { useTRPC } from "~/trpc/client";

export const useAskMatch = () => {
  const trpc = useTRPC();

  const mutation = useMutation(trpc.ai.ask.mutationOptions());

  return {
    askMatch: mutation.mutate,
    answer: mutation.data,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    reset: mutation.reset,
  };
};

export function useInningsSummaries(matchId: string) {
  const trpc = useTRPC();
  return useQuery({
    ...trpc.ai.summaries.queryOptions({ matchId }),
    staleTime: 0,
    refetchInterval: 4000,
  });
}

export function useCommentary(matchId: string, lang: CommentaryLanguage = "en") {
  const trpc = useTRPC();
  return useQuery({
    ...trpc.ai.commentary.queryOptions({ matchId, limit: 30, lang }),
    staleTime: 0,
    refetchInterval: 2000,
  });
}
