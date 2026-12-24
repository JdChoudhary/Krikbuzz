"use client";

import { Volume2, VolumeX } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useSound } from "@/hooks/use-sound";
import { comboSound } from "@/lib/combo";
import { impactMetalHeavy001Sound } from "@/lib/impact-metal-heavy-001";
import { successChimeSound } from "@/lib/success-chime";
import { cn } from "@/lib/utils";

import type { BallItem } from "../lib/types";

const STORAGE_KEY = "krikbuzz:match-sounds";

const listeners = new Set<() => void>();
let memoryEnabled: boolean | null = null;

function readStoredEnabled(): boolean | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "on") return true;
    if (stored === "off") return false;
    return null;
  } catch {
    return null;
  }
}

function getSnapshot(): boolean {
  return memoryEnabled ?? readStoredEnabled() ?? false;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      memoryEnabled = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

interface MatchSoundContextValue {
  enabled: boolean;
  toggle: () => void;
}

const MatchSoundContext = createContext<MatchSoundContextValue | null>(null);

export function MatchSoundProvider({ children }: { children: ReactNode }) {
  const enabled = useSyncExternalStore(subscribe, getSnapshot, () => false);

  const toggle = useCallback(() => {
    const next = !(memoryEnabled ?? readStoredEnabled() ?? false);
    memoryEnabled = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Keep the in-memory choice when storage is unavailable.
    }
    listeners.forEach((listener) => listener());
  }, []);

  const value = useMemo(() => ({ enabled, toggle }), [enabled, toggle]);

  return <MatchSoundContext.Provider value={value}>{children}</MatchSoundContext.Provider>;
}

function useMatchSound(): MatchSoundContextValue {
  const value = useContext(MatchSoundContext);
  if (!value) {
    throw new Error("useMatchSound must be used inside MatchSoundProvider");
  }
  return value;
}

/**
 * Plays a short sound for wickets, sixes and fours when new balls arrive.
 * The first load is silent so old balls do not replay on refresh.
 */
export function MatchSoundEffects({ balls }: { balls: BallItem[] }) {
  const { enabled } = useMatchSound();
  const [playWicket] = useSound(impactMetalHeavy001Sound, {
    interrupt: true,
    soundEnabled: enabled,
    volume: 0.55,
  });
  const [playSix] = useSound(comboSound, {
    interrupt: true,
    soundEnabled: enabled,
    volume: 0.5,
  });
  const [playFour] = useSound(successChimeSound, {
    interrupt: true,
    soundEnabled: enabled,
    volume: 0.45,
  });
  const lastSeqRef = useRef<number | null>(null);

  useEffect(() => {
    const sorted = [...balls].sort((a, b) => a.seq - b.seq);
    const latest = sorted[sorted.length - 1];
    if (!latest) return;

    const previousSeq = lastSeqRef.current;
    if (previousSeq === null) {
      lastSeqRef.current = latest.seq;
      return;
    }
    if (latest.seq <= previousSeq) return;

    const fresh = sorted.filter((ball) => ball.seq > previousSeq);
    lastSeqRef.current = latest.seq;
    if (!enabled) return;

    const isWicket = fresh.some((ball) => ball.isWicket);
    const isSix = fresh.some((ball) => !ball.isWicket && ball.isLegal && ball.batterRuns === 6);
    const isFour = fresh.some((ball) => !ball.isWicket && ball.isLegal && ball.batterRuns === 4);

    if (isWicket) playWicket();
    else if (isSix) playSix();
    else if (isFour) playFour();
  }, [balls, enabled, playFour, playSix, playWicket]);

  return null;
}

export function SoundToggle({ className }: { className?: string }) {
  const { enabled, toggle } = useMatchSound();
  return (
    <button
      aria-label={enabled ? "Turn match sounds off" : "Turn match sounds on"}
      aria-pressed={enabled}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-background text-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 active:scale-95 sm:size-10",
        !enabled && "text-muted-foreground",
        className,
      )}
      onClick={toggle}
      title={enabled ? "Match sounds on" : "Match sounds off"}
      type="button"
    >
      {enabled ? (
        <Volume2 aria-hidden="true" className="size-4" />
      ) : (
        <VolumeX aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}
