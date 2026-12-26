"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { eventSchema } from "@repo/realtime";
import { socketUrl } from "~/lib/socket-url";
import { useTRPC } from "~/trpc/client";

function subscribeNetwork(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

// Bootstrap with HTTP. The last delivery actually in the cache is the reconnect cursor.
export function useMatchStream(matchId: string, since: number | undefined, ready: boolean) {
  const online = useSyncExternalStore(
    subscribeNetwork,
    () => navigator.onLine,
    () => true,
  );
  const trpc = useTRPC();
  const cache = useQueryClient();
  useEffect(() => {
    if (!online || !ready || since === undefined) return;
    const feed = trpc.matches.getBalls.queryKey({ matchId, since });
    const board = trpc.matches.getScoreboard.queryKey({ matchId });
    const leaders = trpc.predictions.leaderboard.queryKey({ matchId });
    let socket: WebSocket | undefined;
    let retry: number | undefined;
    let failures = 0;
    let stopped = false;
    const refresh = (queryKey: readonly unknown[]) => void cache.invalidateQueries({ queryKey });
    function connect() {
      const url = socketUrl();
      const cursor = cache.getQueryData(feed)?.balls.at(-1)?.seq ?? since;
      url.searchParams.set("matchId", matchId);
      url.searchParams.set("since", String(cursor));
      const ws = new WebSocket(url);
      socket = ws;
      ws.onopen = () => {
        if (stopped) return;
        failures = 0;
        refresh(leaders);
        if (matchId.startsWith("sm-")) refresh(board);
      };
      ws.onmessage = ({ data }) => {
        if (stopped) return;
        let payload: unknown;
        try {
          payload = JSON.parse(data);
        } catch {
          return;
        }
        const result = eventSchema.safeParse(payload);
        if (!result.success || result.data.matchId !== matchId) return;
        const event = result.data;
        if (
          event.type === "score" &&
          event.scoreboard.matchId === matchId &&
          event.revision > (cache.getQueryData(board)?.revision ?? 0)
        ) {
          void cache.cancelQueries({ queryKey: board });
          cache.setQueryData(board, event.scoreboard);
          return;
        }
        if (event.type !== "ball") return;
        if (event.cycleStart !== since) {
          refresh(board);
          refresh(leaders);
          return;
        }
        const last = cache.getQueryData(feed)?.balls.at(-1)?.seq ?? since;
        if (event.seq > last + 1) {
          ws.close();
          return;
        }
        cache.setQueryData(feed, (old) => {
          if (!old || event.seq <= (old.balls.at(-1)?.seq ?? since)) return old;
          return { balls: [...old.balls, event] };
        });
        const score = cache.getQueryData(board);
        if (!score || score.currentSeq >= event.seq) return;
        const inning = score.current;
        if (!inning || inning.id !== event.inningsId || score.currentSeq + 1 !== event.seq) {
          refresh(board);
          return;
        }
        const totalRuns = inning.totalRuns + event.runs;
        const totalWickets = inning.totalWickets + Number(event.isWicket);
        const legalBalls = inning.legalBalls + Number(event.isLegal);
        if (event.isLegal && legalBalls % 6 === 0) refresh(leaders);
        const current = {
          ...inning,
          totalRuns,
          totalWickets,
          legalBalls,
          extras: inning.extras + event.extraRuns,
          overs: Math.floor(legalBalls / 6) + "." + (legalBalls % 6),
          runRate: legalBalls ? Math.round((totalRuns * 600) / legalBalls) / 100 : 0,
        };
        cache.setQueryData(board, {
          ...score,
          currentSeq: event.seq,
          current,
          innings: score.innings.map((i) => (i.id === current.id ? current : i)),
        });
        if (
          totalWickets >= 10 ||
          legalBalls >= score.oversPerInnings * 6 ||
          (inning.targetRuns !== null && totalRuns >= inning.targetRuns)
        )
          refresh(board);
      };
      ws.onclose = () => {
        if (stopped) return;
        refresh(board);
        refresh(feed);
        retry = window.setTimeout(
          connect,
          Math.min(5000, 500 * 2 ** failures++) + Math.random() * 300,
        );
      };
    }
    connect();
    return () => {
      stopped = true;
      window.clearTimeout(retry);
      socket?.close();
    };
  }, [cache, trpc, matchId, since, ready, online]);
  return online;
}
