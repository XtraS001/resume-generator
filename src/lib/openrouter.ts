import OpenAI from "openai";

const API_KEY = process.env.OPENROUTER_API_KEY;
const BASE_URL = process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
const DEFAULT_MODEL = process.env.OPENROUTER_MODEL ?? "google/gemma-4-31b-it:free";
const APP_URL = process.env.NEXTAUTH_URL ?? "http://localhost:3000";

const client = new OpenAI({
  apiKey: API_KEY ?? "missing-openrouter-key",
  baseURL: BASE_URL,
  defaultHeaders: {
    "HTTP-Referer": APP_URL,
    "X-Title": "Resume AI",
  },
});

export interface LLMCallOptions {
  system: string;
  user: string;
  model?: string;
  temperature?: number;
  maxRetries?: number;
}

export async function callLLM(options: LLMCallOptions): Promise<string> {
  if (!API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not set. Add it to .env to use LLM features.");
  }

  const { system, user, model, temperature = 0.3, maxRetries = 2 } = options;
  const targetModel = model ?? DEFAULT_MODEL;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model: targetModel,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature,
      });
      const content = completion.choices[0]?.message?.content;
      if (!content) throw new Error("Empty response from LLM");
      return content;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }
  const message = lastError instanceof Error ? lastError.message : "LLM call failed";
  throw new Error(`LLM call failed after ${maxRetries + 1} attempts: ${message}`);
}

export async function callLLMForJson<T = unknown>(options: LLMCallOptions): Promise<T> {
  const maxJsonRetries = options.maxRetries ?? 2;
  let currentUser = options.user;

  for (let attempt = 0; ; attempt++) {
    const raw = await callLLM({
      system: options.system,
      user: currentUser,
      model: options.model,
      temperature: options.temperature,
    });
    try {
      return extractJson(raw) as T;
    } catch (err) {
      const parseError = (err as Error).message;
      if (attempt >= maxJsonRetries) {
        throw new Error(
          `LLM did not return valid JSON after ${attempt + 1} attempts. ` +
            `Parse error: ${parseError}. Output preview: ${raw.slice(0, 300)}`,
        );
      }
      currentUser = `${options.user}\n\nIMPORTANT: Your previous response was not valid JSON (${parseError}). Output ONLY a single valid JSON object, with no preamble, no markdown fences, and no explanation.`;
    }
  }
}

function extractJson(raw: string): unknown {
  let cleaned = raw.trim();

  cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("No JSON object found in response");
  }
  cleaned = cleaned.slice(firstBrace, lastBrace + 1);

  return JSON.parse(cleaned);
}
