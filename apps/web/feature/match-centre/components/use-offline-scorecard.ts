"use client";

import { useEffect, useState } from "react";
import { saveScorecard, snapshotFor } from "../lib/offline-scorecard";
import type { BallItem, Scoreboard } from "../lib/types";

export function useOfflineScorecard(
  board: Scoreboard | undefined,
  balls: BallItem[],
  ready: boolean,
) {
  const [savedAt, setSavedAt] = useState<number | null>();
  useEffect(() => {
    if (!ready || !board || !navigator.onLine) return;
    const snapshot = snapshotFor(board, balls);
    if (!snapshot) return;
    let active = true;
    void saveScorecard(snapshot).then(
      (time) => {
        if (active) setSavedAt(time);
      },
      () => {
        if (active) setSavedAt(null);
      },
    );
    return () => {
      active = false;
    };
  }, [board, balls, ready]);
  return savedAt;
}
