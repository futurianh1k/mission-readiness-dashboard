import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";

export function createResponsesCall(
  request: Request,
  config: {
    baseURL: string;
    apiKey: string;
    model: string;
    reasoningEffort?: string;
    fetch?: typeof fetch;
  },
  messages: ModelMessage[],
  instructions?: string,
) {
  const endpoint = new URL(config.baseURL);
  if (endpoint.pathname === "/") endpoint.pathname = "/v1";
  const provider = createOpenAI({
    baseURL: endpoint.href.replace(/\/+$/, ""),
    apiKey: config.apiKey,
    ...(config.fetch ? { fetch: config.fetch } : {}),
  });
  const result = streamText({
    // Standard OpenAI-compatible Chat Completions works with Ollama, vLLM, LiteLLM, and OpenAI.
    model: provider.chat(config.model),
    ...(instructions ? { system: instructions } : {}),
    messages,
    abortSignal: request.signal,
    maxRetries: 0,
    ...(config.reasoningEffort
      ? { providerOptions: { openai: { reasoningEffort: config.reasoningEffort } } }
      : {}),
  });
  return { result };
}
