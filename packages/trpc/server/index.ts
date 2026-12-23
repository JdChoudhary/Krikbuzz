import { router } from "./trpc";

import { healthRouter } from "./routes/health/route";
import { matchesRouter } from "./routes/matches/route";

export const serverRouter = router({
  health: healthRouter,
  matches: matchesRouter,
});

export { createContext } from "./context";
export type ServerRouter = typeof serverRouter;
