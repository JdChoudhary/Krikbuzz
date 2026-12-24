"use client";
import { useState } from "react";
import { authClient } from "~/feature/auth/lib/auth-client";
import { useFanChat } from "~/hooks/api/chat";
import { ChatPanel } from "./components/chat-panel";

export function MatchChat({ matchId }: { matchId: string }) {
  const [text, setText] = useState("");
  const session = authClient.useSession();
  const { messages, historyError, isLoading, send } = useFanChat(matchId);
  return (
    <ChatPanel
      matchId={matchId}
      messages={messages}
      text={text}
      isLoading={isLoading}
      needAuth={!session.data}
      pending={send.isPending}
      error={send.error?.message ?? historyError?.message ?? null}
      onTextChange={(value) => {
        send.reset();
        setText(value);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!send.isPending && text.trim())
          send.mutate({ matchId, text: text.trim() }, { onSuccess: () => setText("") });
      }}
    />
  );
}

export function FanChat({ matchId }: { matchId: string }) {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <h1 className="break-words text-2xl font-bold tracking-tight">Match thread · {matchId}</h1>
      <MatchChat matchId={matchId} />
    </main>
  );
}
