import { createChatModel } from "../ai/provider";
import { recordAiScore, withAiTrace, type AiTrace } from "../ai/telemetry";
import type { ChatModerator } from "./model";

// Reject obvious abuse locally without sending those messages to a provider.
const abusive =
  /\b(?:idiots?|stupid|losers?|moron|abuse|bastard|asshole|bitch|fuck(?:ing)?|shit|chutiya|madarchod|bhenchod|hate you|shut up|kill (?:yourself|you))\b/iu;
export function createChatModerator(
  env: Record<string, string | undefined> = process.env,
  request: typeof fetch = fetch,
): ChatModerator {
  const model = createChatModel(env, request);
  return async (text, context) => {
    const normalized = text
      .normalize("NFKC")
      .replace(/\p{Cf}/gu, "")
      .replace(/\s+/g, " ");
    if (abusive.test(normalized)) return true;
    if (!model) {
      if (env.NODE_ENV === "prod" || env.NODE_ENV === "production")
        throw new Error("Chat moderation not configured");
      return false;
    }
    const trace: AiTrace = {
      functionId: "chat.moderation",
      traceName: "chat.moderation",
      tags: ["chat", "moderation"],
      sessionId: context?.matchId ? "chat:" + context.matchId : undefined,
      metadata: context?.matchId ? { matchId: context.matchId } : undefined,
    };
    return withAiTrace(trace, async () => {
      let verdict: string;
      try {
        verdict = await model.complete(normalized, trace);
      } catch {
        recordAiScore({
          name: "moderation_valid",
          value: 0,
          comment: "Moderation provider failed.",
        });
        throw new Error("Moderation failed");
      }
      if (verdict === "BLOCK" || verdict === "ALLOW") {
        recordAiScore({ name: "moderation_valid", value: 1 });
        return verdict === "BLOCK";
      }
      recordAiScore({
        name: "moderation_valid",
        value: 0,
        comment: "Unexpected moderation verdict.",
      });
      throw new Error("Moderation failed");
    });
  };
}
