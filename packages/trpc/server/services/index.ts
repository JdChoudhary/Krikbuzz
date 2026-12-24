import {
  AiService,
  ChatService,
  BallService,
  DemoService,
  PredictionService,
  MatchService,
} from "@repo/services";

export const matchService = new MatchService();
export const ballService = new BallService();
export const demoService = new DemoService();
export const predictionService = new PredictionService();
export const chatService = new ChatService();
export const aiService = new AiService();
