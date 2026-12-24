import { Loader2, Sparkles } from "lucide-react";

const SUGGESTED_QUESTIONS = [
  "Who is the top scorer right now?",
  "What is the current run rate?",
  "How many runs are needed to win?",
  "Who is bowling the current over?",
];

export function AskPanel({
  question,
  onQuestionChange,
  onSubmit,
  onSuggest,
  pending,
  error,
  answer,
  onReset,
}: {
  question: string;
  onQuestionChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onSuggest: (question: string) => void;
  pending: boolean;
  error: string | null;
  answer?: { answer: string } | null;
  onReset: () => void;
}) {
  return (
    <section
      aria-busy={pending}
      aria-labelledby="ask-heading"
      className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"
      id="ask"
    >
      <h2
        className="flex items-center gap-1.5 text-sm font-semibold tracking-tight"
        id="ask-heading"
      >
        <Sparkles aria-hidden="true" className="size-4" />
        Ask the match
      </h2>
      <p className="mt-1 text-xs text-muted-foreground" id="ask-help">
        Answers use the recorded score and deliveries.
      </p>

      <div aria-label="Suggested questions" className="mt-3 flex flex-wrap gap-1.5" role="group">
        {SUGGESTED_QUESTIONS.map((suggestion) => (
          <button
            className="inline-flex min-h-11 items-center rounded-full border border-input bg-background px-3 text-[11px] font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9"
            disabled={pending}
            key={suggestion}
            onClick={() => onSuggest(suggestion)}
            type="button"
          >
            {suggestion}
          </button>
        ))}
      </div>

      <form className="mt-3 flex gap-2" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="ask-input">
          Question about the match
        </label>
        <input
          readOnly={pending}
          aria-describedby="ask-help"
          aria-invalid={Boolean(error)}
          className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm shadow-xs placeholder:text-muted-foreground/70 focus-visible:border-foreground/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
          id="ask-input"
          maxLength={500}
          onChange={(event) => {
            onQuestionChange(event.target.value);
            if (answer || error) onReset();
          }}
          enterKeyHint="send"
          placeholder="Who is the top scorer?"
          value={question}
        />
        <button
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[opacity,transform] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:opacity-50"
          disabled={pending || !question.trim()}
          type="submit"
        >
          {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {pending ? "Asking…" : "Ask"}
        </button>
      </form>

      {pending && (
        <div
          aria-live="polite"
          className="mt-3 flex items-center gap-2 rounded-xl border bg-background/60 px-3.5 py-3 text-xs text-muted-foreground"
          role="status"
        >
          <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin text-sky-500" />
          Reading the match and checking live facts…
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
      {!pending && answer && (
        <div
          aria-live="polite"
          className="mt-3 rounded-xl border bg-background/60 px-3.5 py-3 text-sm leading-relaxed"
          role="status"
        >
          {answer.answer}
        </div>
      )}
    </section>
  );
}
