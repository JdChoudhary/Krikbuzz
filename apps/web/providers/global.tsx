"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import React, { useState } from "react";
import { Toaster } from "@/components/ui/toast";

// import { trpc } from "@/trpc/client";
import type { ServerRouter } from "@repo/trpc/client";
import { createTRPCClient } from "@repo/trpc/client";
import { TRPCProvider, useTRPCClient } from "~/trpc/client";
import { createTRPCHttpBatchClientClient } from "@/trpc/create-client";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnMount: true,
      staleTime: Infinity,
    },
  },
});

export const GlobalProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // const [trpcClient] = useState(() =>
  //   trpc.createClient({
  //     links: [createTRPCHttpBatchClientClient()],
  //   }),
  // );
  const [trpcClient] = useState(() =>
    createTRPCClient<ServerRouter>({
      links: [createTRPCHttpBatchClientClient()],
    }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <NextThemesProvider
        attribute="class"
        defaultTheme="light"
        enableSystem
        disableTransitionOnChange
      >  
       <TooltipProvider>  
          <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
        {children}
        <Toaster />
      </TRPCProvider>
      </TooltipProvider>
      </NextThemesProvider>
    </QueryClientProvider>
  );
};
