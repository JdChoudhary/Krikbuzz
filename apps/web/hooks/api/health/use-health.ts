import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/client";

export const useHealth = () => {
  const trpc = useTRPC();
  const query = useQuery(trpc.health.getHealth.queryOptions());
  return {
    status: query.data?.status,
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};
