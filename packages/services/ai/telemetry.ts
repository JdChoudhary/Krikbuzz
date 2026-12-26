import { LangfuseSpanProcessor } from "@langfuse/otel";
import { LangfuseClient } from "@langfuse/client";
import { propagateAttributes, startActiveObservation } from "@langfuse/tracing";
import { LangfuseVercelAiSdkIntegration } from "@langfuse/vercel-ai-sdk";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { registerTelemetry } from "ai";

export type AiTrace = {
  functionId: string;
  traceName?: string;
  tags?: string[];
  metadata?: Record<string, string>;
  sessionId?: string;
  userId?: string;
};

let started = false;
let nodeSdk: NodeSDK | undefined;
let langfuseClient: LangfuseClient | undefined;

export function isAiTracingEnabled(env: Record<string, string | undefined> = process.env) {
  return Boolean(env.LANGFUSE_PUBLIC_KEY?.trim() && env.LANGFUSE_SECRET_KEY?.trim());
}

/**
 * Register the Langfuse OpenTelemetry exporter and the AI SDK v7 integration.
 * Safe to call more than once and does nothing when Langfuse keys are absent.
 */
export function startAiTelemetry(env: Record<string, string | undefined> = process.env) {
  if (started) return langfuseClient !== undefined;
  started = true;
  const publicKey = env.LANGFUSE_PUBLIC_KEY?.trim();
  const secretKey = env.LANGFUSE_SECRET_KEY?.trim();
  if (!publicKey && !secretKey) return false;
  if (!publicKey || !secretKey) {
    console.warn(
      "Langfuse tracing disabled: set both LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY.",
    );
    return false;
  }
  try {
    const baseUrl = env.LANGFUSE_BASE_URL?.trim() || undefined;
    const environment =
      env.LANGFUSE_TRACING_ENVIRONMENT?.trim() ||
      (env.NODE_ENV === "production" ? "production" : "development");
    const processor = new LangfuseSpanProcessor({
      publicKey,
      secretKey,
      ...(baseUrl ? { baseUrl } : {}),
      environment,
    });
    const sdk = new NodeSDK({ spanProcessors: [processor] });
    sdk.start();
    registerTelemetry(new LangfuseVercelAiSdkIntegration());
    langfuseClient = new LangfuseClient({
      publicKey,
      secretKey,
      ...(baseUrl ? { baseUrl } : {}),
    });
    nodeSdk = sdk;
    return true;
  } catch (error) {
    console.warn("Langfuse tracing failed to start. AI calls will run without tracing.", error);
    langfuseClient = undefined;
    return false;
  }
}

export async function shutdownAiTelemetry() {
  const tasks: Array<Promise<void>> = [];
  if (langfuseClient) tasks.push(langfuseClient.shutdown());
  if (nodeSdk) tasks.push(nodeSdk.shutdown());
  await Promise.allSettled(tasks);
  langfuseClient = undefined;
  nodeSdk = undefined;
  started = false;
}

/** Run an AI call inside a Langfuse trace with attribution metadata. */
export async function withAiTrace<T>(trace: AiTrace, fn: () => Promise<T>): Promise<T> {
  if (!langfuseClient || !isAiTracingEnabled()) return fn();
  const name = trace.traceName ?? trace.functionId;
  return startActiveObservation(name, async () => {
    return propagateAttributes(
      {
        traceName: name,
        tags: trace.tags,
        metadata: trace.metadata,
        sessionId: trace.sessionId,
        userId: trace.userId,
      },
      fn,
    );
  });
}

/** Attach a quality score to the active trace. Silently no-ops without Langfuse. */
export function recordAiScore({
  name,
  value,
  comment,
}: {
  name: "grounding_valid" | "moderation_valid";
  value: number;
  comment?: string;
}) {
  if (!langfuseClient || !isAiTracingEnabled()) return;
  try {
    langfuseClient.score.activeTrace({ name, value, comment });
  } catch {
    // Observability must never break scoring, answers or chat moderation.
  }
}
