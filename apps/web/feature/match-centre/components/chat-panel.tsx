import Link from "next/link";

import { useEffect, useRef } from "react";
import { formatDisplayName } from "@/lib/format-name";
import type { ChatMessage } from "../lib/types";

export function ChatPanel({
  matchId,
  messages,
  text,
  onTextChange,
  onSubmit,
  pending,
  error,
  needAuth,
  isLoading,
}: {
  matchId: string;
  messages: ChatMessage[];
  text: string;
  onTextChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  pending: boolean;
  error: string | null;
  needAuth: boolean;
  isLoading: boolean;
}) {
  const list = useRef<HTMLOListElement>(null);
  const last = messages.at(-1)?.id;
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [last]);
  return (
    <section
      aria-labelledby="chat-heading"
      className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      id="chat"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight" id="chat-heading">
          Fan chat
        </h2>
        {!isLoading && messages.length > 0 && (
          <span className="text-[11px] text-muted-foreground">{messages.length} recent</span>
        )}
      </div>

      {isLoading ? (
        <div className="mt-3 flex flex-col gap-1.5" role="status" aria-label="Loading chat">
          <div className="h-8 animate-pulse rounded-lg bg-muted" />
          <div className="h-8 animate-pulse rounded-lg bg-muted" />
          <div className="h-8 w-2/3 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : messages.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed px-3.5 py-5 text-center text-xs text-muted-foreground">
          No messages yet. Say hello to other fans.
        </p>
      ) : (
        <ol
          ref={list}
          aria-label="Chat messages"
          aria-live="polite"
          aria-relevant="additions"
          className="mt-3 flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-0.5"
          id="chat-messages"
        >
          {messages.map((message) => (
            <li
              className="flex items-baseline gap-2 rounded-lg border bg-background/60 px-2.5 py-1.5"
              key={message.id}
            >
              <p className="min-w-0 flex-1 break-words text-[13px] leading-snug text-foreground">
                <strong className="mr-2 text-primary">{formatDisplayName(message.name)}</strong>
                {message.text}
              </p>
              <time
                className="shrink-0 text-[10px] text-muted-foreground tabular-nums"
                dateTime={String(message.createdAt)}
              >
                {new Date(message.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </li>
          ))}
        </ol>
      )}

      {needAuth ? (
        <p className="mt-3 rounded-xl border bg-muted/50 px-3.5 py-3 text-sm">
          <Link
            className="font-medium underline underline-offset-4"
            href={
              "/login?redirect=" +
              encodeURIComponent("/matches/" + encodeURIComponent(matchId) + "/chat")
            }
          >
            Sign in
          </Link>{" "}
          to join the chat.
        </p>
      ) : (
        <form className="mt-3 flex gap-2" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="chat-input">
            Chat message
          </label>
          <input
            aria-describedby={error ? "chat-error" : undefined}
            disabled={pending}
            autoComplete="off"
            enterKeyHint="send"
            aria-invalid={Boolean(error)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm shadow-xs placeholder:text-muted-foreground/70 focus-visible:border-foreground/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 aria-[invalid=true]:border-destructive"
            id="chat-input"
            maxLength={500}
            onChange={(event) => onTextChange(event.target.value)}
            placeholder="Message the match thread"
            value={text}
          />
          <button
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[opacity,transform] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:opacity-50"
            disabled={pending || !text.trim()}
            type="submit"
          >
            {pending ? "Sending…" : "Send"}
          </button>
        </form>
      )}
      {error && (
        <p className="mt-2 text-xs font-medium text-destructive" id="chat-error" role="alert">
          {error}
        </p>
      )}
      {error && !needAuth && text.trim() && (
        <p className="mt-1 text-[11px] text-muted-foreground">Your draft is still in the box.</p>
      )}
    </section>
  );
}
