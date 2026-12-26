import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/client";

export function useWinnerPoll(matchId: string, cycle: number, viewer?: string) {
  const trpc = useTRPC(),
    client = useQueryClient();
  const input = { matchId, cycle, viewer };
  const options = trpc.votes.get.queryOptions(input);
  const { queryKey } = options;
  const poll = useQuery({ ...options, queryKey, refetchInterval: 15000 });
  const vote = useMutation(
    trpc.votes.cast.mutationOptions({
      onSuccess: async (result) => {
        await client.cancelQueries({ queryKey });
        client.setQueryData(queryKey, result);
      },
    }),
  );
  return { poll, vote };
}
