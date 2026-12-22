# Project rules

## Feature folders

- Put feature code inside `apps/web/feature/<feature>/`.
- Put clients and pure helpers in `feature/<feature>/lib`.


## API hooks in the web app

All tRPC calls in `apps/web` must live in hooks. Do not call tRPC procedures directly in components.

- Put every hook in `index.ts` inside a service folder under `apps/web/hooks/api/`, for example `apps/web/hooks/api/health/index.ts`.
  - Name the service folder after the tRPC router (`health`, ...).
- Use `useTRPC()` from `~/trpc/client` and the TanStack Query hooks from `@tanstack/react-query`:
  - Queries: `useQuery(trpc.<router>.<procedure>.queryOptions())`
  - Mutations: `useMutation(trpc.<router>.<procedure>.mutationOptions({ onSuccess }))`
- Invalidate queries with `useQueryClient()`:
  - One procedure: `queryClient.invalidateQueries(trpc.<router>.<procedure>.queryFilter())`
  - A whole router: `queryClient.invalidateQueries(trpc.<router>.pathFilter())`
- Return a small object with the action and state, for example:

```ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/client";

export const useCreateForm = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const mutation = useMutation(
    trpc.form.create.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.form.pathFilter());
      },
    }),
  );

  return {
    createForm: mutation.mutateAsync,
    error: mutation.error,
    isError: mutation.isError,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
  };
};
```

- Components import the hook from `~/hooks/api/<service>`.
- Server components may call `api` from `@/trpc/server` for server-side data loading only.
