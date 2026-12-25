import { useMutation, useQuery } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/client";
export function useWicketPush() {
  const trpc = useTRPC();
  const key = useQuery(trpc.push.publicKey.queryOptions(undefined, { staleTime: 300000 }));
  const device = useMutation(trpc.push.device.mutationOptions());
  return {
    publicKey: key.data,
    loading: key.isLoading,
    manage: device.mutateAsync,
    pending: device.isPending,
  };
}
