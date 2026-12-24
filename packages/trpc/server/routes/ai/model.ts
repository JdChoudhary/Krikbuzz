import { z } from "../../schema";

export const askMatchInputSchema = z.object({
  matchId: z.string().min(1),
  question: z
    .string()
    .trim()
    .refine((value) => !value.includes("\0"))
    .min(1)
    .max(500),
});

export const askMatchOutputSchema = z.object({
  answer: z.string(),
});

export const commentaryInput = z.object({
  matchId: z.string().min(1),
  since: z.number().int().min(0).max(2147483647).optional(),
  limit: z.number().int().min(1).max(200).optional(),
});
export const commentaryOutput = z.array(
  z.object({
    ballId: z.string().uuid(),
    seq: z.number().int(),
    innings: z.number().int(),
    over: z.number().int(),
    ballInOver: z.number().int(),
    content: z.string(),
    model: z.string(),
  }),
);
