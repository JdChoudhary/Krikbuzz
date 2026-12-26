import assert from "node:assert/strict";
import test from "node:test";

import { createAskModel, createChatModel, createCommentaryModel, createModel } from "./provider";

function geminiResponse(text: string, status = 200) {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: { role: "model", parts: [{ text }] },
          finishReason: "STOP",
          index: 0,
        },
      ],
      usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

test("creates a Gemini model from env and calls the Google AI SDK", async () => {
  let requestUrl = "";
  let requestBody = "";
  const model = createModel(
    { MATCH_LLM_KEY: "test-key", MATCH_LLM_MODEL: "gemini-test" },
    async (url, init) => {
      requestUrl = String(url);
      requestBody = String(init?.body ?? "");
      return geminiResponse("Short line.");
    },
  );
  assert.ok(model);
  assert.equal(model.name, "gemini-test");
  assert.equal(await model.complete("Say hi"), "Short line.");
  assert.match(requestUrl, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-test/);
  assert.match(requestBody, /Say hi/);
});

test("supports the shared Google key and defaults to a Gemini model", async () => {
  let requestUrl = "";
  const model = createModel(
    { GOOGLE_GENERATIVE_AI_API_KEY: "shared-key" },
    async (url, init) => {
      requestUrl = String(url);
      const config = JSON.parse(String(init?.body)).generationConfig;
      assert.equal(config.thinkingConfig.thinkingLevel, "minimal");
      return geminiResponse("Shared line.");
    },
  );
  assert.ok(model);
  assert.equal(model.name, "gemini-3.1-flash-lite");
  assert.equal(await model.complete("Hello"), "Shared line.");
  assert.match(requestUrl, /models\/gemini-3\.1-flash-lite:generateContent/);
});

test("returns undefined when no AI settings exist and rejects partial settings", () => {
  assert.equal(createModel({}), undefined);
  assert.equal(createCommentaryModel({}), undefined);
  assert.equal(createAskModel({}), undefined);
  assert.equal(createChatModel({}), undefined);
  assert.throws(() => createModel({ MATCH_LLM_MODEL: "gemini-test" }));
});

test("uses separate default model buckets for commentary, ask and chat moderation", () => {
  const env = { GOOGLE_GENERATIVE_AI_API_KEY: "shared-key" };
  assert.equal(createCommentaryModel(env)?.name, "gemini-3.1-flash-lite");
  assert.equal(createAskModel(env)?.name, "gemini-3.1-flash-lite");
  assert.equal(createChatModel(env)?.name, "gemini-3.1-flash-lite");
});

test("per-feature keys and models override defaults independently", () => {
  const env = {
    GOOGLE_GENERATIVE_AI_API_KEY: "shared-key",
    COMMENTARY_LLM_MODEL: "gemini-comm",
    ASK_LLM_MODEL: "gemini-ask",
    CHAT_LLM_KEY: "chat-key",
    CHAT_LLM_MODEL: "gemini-chat",
  };
  assert.equal(createCommentaryModel(env)?.name, "gemini-comm");
  assert.equal(createAskModel(env)?.name, "gemini-ask");
  assert.equal(createChatModel(env)?.name, "gemini-chat");
  assert.equal(
    createChatModel({ MATCH_LLM_KEY: "match-key", MATCH_LLM_MODEL: "gemini-match" }),
    undefined,
  );
});

test("chat model uses the shared key with a separate chat model when configured", async () => {
  let requestUrl = "";
  const model = createChatModel(
    { GOOGLE_GENERATIVE_AI_API_KEY: "shared-key", CHAT_LLM_MODEL: "gemini-chat" },
    async (url) => {
      requestUrl = String(url);
      return geminiResponse("ALLOW");
    },
  );
  assert.ok(model);
  assert.equal(model.name, "gemini-chat");
  assert.equal(await model.complete("Nice shot"), "ALLOW");
  assert.match(requestUrl, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-chat/);
});

test("chat key alone uses a separate default chat model", () => {
  const model = createChatModel({
    CHAT_LLM_KEY: "chat-key",
    MATCH_LLM_KEY: "match-key",
    MATCH_LLM_MODEL: "gemini-match",
  });
  assert.ok(model);
  assert.equal(model.name, "gemini-3.1-flash-lite");
});

test("chat moderation model uses separate settings and system instruction", async () => {
  let requestBody = "";
  const model = createChatModel(
    {
      CHAT_LLM_KEY: "chat-key",
      CHAT_LLM_MODEL: "gemini-chat",
      MATCH_LLM_KEY: "match-key",
      MATCH_LLM_MODEL: "gemini-match",
    },
    async (_url, init) => {
      requestBody = String(init?.body ?? "");
      return geminiResponse("BLOCK");
    },
  );
  assert.ok(model);
  assert.equal(model.name, "gemini-chat");
  assert.equal(await model.complete("Not nice"), "BLOCK");
  assert.match(requestBody, /Moderate cricket fan chat/);
});

test("propagates Gemini API errors so callers can fall back or fail closed", async () => {
  const model = createModel(
    { MATCH_LLM_KEY: "test-key", MATCH_LLM_MODEL: "gemini-test" },
    async () => new Response("server error", { status: 500 }),
  );
  assert.ok(model);
  await assert.rejects(() => model.complete("Hello"));
});
