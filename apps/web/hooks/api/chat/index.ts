import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/client";
import { env } from "~/env.js";
import type { ChatMessage } from "~/feature/match-centre/lib/types";

function append(messages: ChatMessage[] = [], message: ChatMessage) {
  if (messages.some((row) => row.id === message.id)) return messages;
  return [...messages, message]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .slice(-50);
}

export function useFanChat(matchId: string) {
  const trpc = useTRPC();
  const cache = useQueryClient();
  const options = trpc.chat.list.queryOptions({ matchId });
  const history = useQuery({ ...options, staleTime: 0, refetchInterval: 15000 });
  const send = useMutation(
    trpc.chat.send.mutationOptions({
      onSuccess(message) {
        cache.setQueryData(options.queryKey, (rows) => append(rows, message));
      },
    }),
  );

  useEffect(() => {
    const queryKey = trpc.chat.list.queryKey({ matchId });
    const defaultOrigin =
      window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? window.location.protocol + "//" + window.location.hostname + ":8000"
        : window.location.origin;
    const url = new URL(
      env.NEXT_PUBLIC_WS_URL || "/ws",
      new URL(env.NEXT_PUBLIC_API_URL || defaultOrigin, window.location.href),
    );
    url.protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:";
    url.search = new URLSearchParams({ matchId, stream: "chat" }).toString();
    let stopped = false;
    let timer: number | undefined;
    let socket: WebSocket | undefined;
    let failures = 0;
    function connect() {
      if (stopped) return;
      const ws = new WebSocket(url);
      socket = ws;
      ws.onmessage = ({ data }) => {
        if (stopped) return;
        let event;
        try {
          event = JSON.parse(data);
        } catch {
          return;
        }
        if (event?.matchId !== matchId) return;
        if (event.type === "chat.ready") {
          failures = 0;
          void cache.invalidateQueries({ queryKey });
        }
        if (event.type === "chat.message" && event.message?.matchId === matchId) {
          const message = event.message as ChatMessage;
          if (
            ![message.id, message.name, message.createdAt, message.text].every(
              (v) => typeof v === "string",
            )
          )
            return;
          cache.setQueryData(queryKey, (rows) => append(rows, message));
        }
      };
      ws.onclose = () => {
        if (!stopped)
          timer = window.setTimeout(
            connect,
            Math.min(15000, 1000 * 2 ** failures++) + Math.random() * 500,
          );
      };
    }
    connect();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      socket?.close();
    };
  }, [cache, trpc, matchId]);
  return {
    messages: history.data ?? [],
    isLoading: history.isLoading,
    historyError: history.error,
    send,
  };
}
