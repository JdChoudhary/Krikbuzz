import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTRPC } from "~/trpc/client";

export const useProfile = () => {
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.profile.get.queryOptions(),
    retry: false,
    staleTime: 0,
  });
  return {
    profile: query.data,
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useUpdateLeaderboardVisibility = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const mutation = useMutation(
    trpc.profile.updatePreferences.mutationOptions({
      onSuccess: async (profile) => {
        queryClient.setQueryData(trpc.profile.get.queryKey(), profile);
        await Promise.all([
          queryClient.invalidateQueries(trpc.profile.pathFilter()),
          queryClient.invalidateQueries(trpc.predictions.pathFilter()),
        ]);
      },
    }),
  );

  return {
    updateVisibility: mutation.mutateAsync,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};
