"use client";

import { ChevronDown, Languages } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

import {
  COMMENTARY_LANGUAGES,
  DEFAULT_COMMENTARY_LANGUAGE,
  detectCommentaryLanguage,
  isCommentaryLanguage,
  type CommentaryLanguage,
} from "../lib/commentary-languages";

const STORAGE_KEY = "krikbuzz:commentary-language";

const listeners = new Set<() => void>();
let memoryLanguage: CommentaryLanguage | null = null;

function readStoredLanguage(): CommentaryLanguage | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored && isCommentaryLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

function getClientSnapshot(): CommentaryLanguage {
  return memoryLanguage ?? readStoredLanguage() ?? detectCommentaryLanguage(window.navigator.language);
}

function subscribeToLanguage(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      memoryLanguage = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

interface CommentaryLanguageContextValue {
  language: CommentaryLanguage;
  setLanguage: (language: CommentaryLanguage) => void;
}

const CommentaryLanguageContext = createContext<CommentaryLanguageContextValue | null>(null);

export function CommentaryLanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(
    subscribeToLanguage,
    getClientSnapshot,
    () => DEFAULT_COMMENTARY_LANGUAGE,
  );

  const setLanguage = useCallback((next: CommentaryLanguage) => {
    memoryLanguage = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Keep the in-memory choice when storage is unavailable.
    }
    listeners.forEach((listener) => listener());
  }, []);

  const value = useMemo(
    () => ({ language, setLanguage }),
    [language, setLanguage],
  );

  return (
    <CommentaryLanguageContext.Provider value={value}>
      {children}
    </CommentaryLanguageContext.Provider>
  );
}

export function useCommentaryLanguage(): CommentaryLanguageContextValue {
  const value = useContext(CommentaryLanguageContext);
  if (!value) {
    throw new Error("useCommentaryLanguage must be used inside CommentaryLanguageProvider");
  }
  return value;
}

export function CommentaryLanguageSelect({ className }: { className?: string }) {
  const { language, setLanguage } = useCommentaryLanguage();
  const current =
    COMMENTARY_LANGUAGES.find((item) => item.code === language) ?? COMMENTARY_LANGUAGES[0]!;

  return (
    <label className={cn("relative inline-flex min-w-0 items-center", className)}>
      <span className="sr-only">Commentary language</span>
      <Languages
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
      />
      <select
        aria-label={`Commentary language: ${current.label}`}
        className="h-11 w-[6.5rem] appearance-none truncate rounded-xl border border-input bg-background pl-7 pr-6 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 sm:h-9 sm:w-[7.75rem] sm:pl-8 sm:text-sm"
        onChange={(event) => {
          const next = event.target.value;
          if (isCommentaryLanguage(next)) setLanguage(next);
        }}
        title={`Commentary language: ${current.label} (${current.nativeLabel})`}
        value={language}
      >
        {COMMENTARY_LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.nativeLabel}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground"
      />
    </label>
  );
}
