import { z } from "../../schema";

export const listChatMessagesInputSchema = z.object({
  matchId: z.string().min(1),
  limit: z.number().int().min(1).max(200).optional(),
});

export const sendChatMessageInputSchema = z.object({
  matchId: z.string().min(1),
  text: z.string().trim().min(1).max(500),
});

export const chatMessageOutputSchema = z.object({
  id: z.string(),
  matchId: z.string(),
  name: z.string(),
  text: z.string(),
  createdAt: z.date(),
});
