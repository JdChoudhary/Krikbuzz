export const CHAT_MAX_LENGTH = 500;
export const CHAT_RATE_LIMIT_MAX = 5;
export const CHAT_RATE_LIMIT_WINDOW_MS = 10_000;
export type ChatModerator = (
  text: string,
  context?: { matchId?: string },
) => Promise<boolean>;
export interface PostChatInput {
  matchId: string;
  userId: string;
  text: string;
}
