import { pushRouter } from "./routes/push/route";
import { aiRouter } from "./routes/ai/route";
import { chatRouter } from "./routes/chat/route";
import { crowdRouter } from "./routes/crowd/route";
import { votesRouter } from "./routes/votes/route";
import { predictionsRouter } from "./routes/predictions/route";
import { profileRouter } from "./routes/profile/route";
import { statsRouter } from "./routes/stats/route";
import { router } from "./trpc";

import { healthRouter } from "./routes/health/route";
import { matchesRouter } from "./routes/matches/route";

export const serverRouter = router({
  health: healthRouter,
  push: pushRouter,
  ai: aiRouter,
  chat: chatRouter,
  crowd: crowdRouter,
  votes: votesRouter,
  matches: matchesRouter,
  predictions: predictionsRouter,
  profile: profileRouter,
  stats: statsRouter,
});

export { isAdmin, resolveSessionUser } from "./trpc";
export { createContext } from "./context";
export type ServerRouter = typeof serverRouter;
