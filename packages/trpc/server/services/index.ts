import {
  AiService,
  ChatService,
  CrowdService,
  BallService,
  DemoService,
  PredictionService,
  ProfileService,
  MatchService,
  SportMonksService,
  CricsheetService,
  StatsService,
  VoteService,
} from "@repo/services";

export const matchService = new MatchService();
export const sportMonksService = new SportMonksService();
export const cricsheetService = new CricsheetService();
export const statsService = new StatsService();
export const ballService = new BallService();
export const demoService = new DemoService();
export const predictionService = new PredictionService();
export const profileService = new ProfileService();
export const chatService = new ChatService();
export const crowdService = new CrowdService();
export const aiService = new AiService();
export const voteService = new VoteService();
