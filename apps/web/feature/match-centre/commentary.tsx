"use client";

import { useState } from "react";
import { useAskMatch, useCommentary } from "~/hooks/api/ai";
import { AskPanel } from "./components/ask-panel";
import {
  CommentaryLanguageProvider,
  CommentaryLanguageSelect,
  useCommentaryLanguage,
} from "./components/commentary-language";

export function MatchQuestions({ matchId }: { matchId: string }) {
  const { askMatch, answer, isPending, error, reset } = useAskMatch();
  const [question, setQuestion] = useState("");
  function submit(value: string) {
    if (!value.trim() || isPending) return;
    setQuestion(value);
    askMatch({ matchId, question: value.trim() });
  }
  return (
    <AskPanel
      question={question}
      onQuestionChange={setQuestion}
      onSuggest={submit}
      onReset={reset}
      onSubmit={(event) => {
        event.preventDefault();
        submit(question);
      }}
      pending={isPending}
      error={error?.message ?? null}
      answer={answer}
    />
  );
}

function MatchCommentaryContent({ matchId }: { matchId: string }) {
  const { language } = useCommentaryLanguage();
  const feed = useCommentary(matchId, language);
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-8" lang={language}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="break-words text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {matchId}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Match commentary</h1>
        </div>
        <CommentaryLanguageSelect />
      </header>
      <MatchQuestions matchId={matchId} />
      <section aria-labelledby="feed-title" className="rounded-2xl border bg-card p-4 shadow-sm">
        <h2 id="feed-title" className="text-sm font-semibold">
          Ball by ball
        </h2>
        {feed.isLoading && <p role="status">Loading commentary…</p>}
        {feed.error && (
          <p role="alert" className="text-destructive">
            {feed.error.message}
          </p>
        )}
        {feed.data?.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">
            Commentary will appear after the first delivery.
          </p>
        )}
        <ol aria-live="polite" aria-relevant="additions" className="mt-2 divide-y">
          {feed.data
            ?.slice()
            .reverse()
            .map((line) => (
              <li key={line.ballId} className="flex items-baseline gap-3 py-3 text-sm">
                <span
                  className="min-w-16 shrink-0 rounded-md bg-muted px-2 py-1 text-center text-xs font-semibold tabular-nums"
                  aria-label={"Innings " + line.innings + ", delivery " + line.seq}
                >
                  #{line.seq}
                </span>
                <p className="min-w-0 break-words">{line.content}</p>
              </li>
            ))}
        </ol>
      </section>
    </main>
  );
}

export function MatchCommentary({ matchId }: { matchId: string }) {
  return (
    <CommentaryLanguageProvider>
      <MatchCommentaryContent matchId={matchId} />
    </CommentaryLanguageProvider>
  );
}
