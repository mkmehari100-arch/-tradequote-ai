import { GoogleGenAI, type Schema } from "@google/genai";

export function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests")
  );
}

export function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("404") || msg.includes("NOT_FOUND");
}

export async function runGeminiContent(params: {
  prompt: string;
  systemInstruction?: string;
  responseSchema?: Schema;
  temperature?: number;
}): Promise<{ text: string; modelUsed: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "PASTE_YOUR_KEY_HERE") {
    return null;
  }

  const ai = new GoogleGenAI({ apiKey });
  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const candidateModels = Array.from(
    new Set([primaryModel, "gemini-2.5-flash-lite"])
  );

  const config: Record<string, unknown> = {
    temperature: params.temperature ?? 0.3,
  };
  if (params.systemInstruction) {
    config.systemInstruction = params.systemInstruction;
  }
  if (params.responseSchema) {
    config.responseMimeType = "application/json";
    config.responseSchema = params.responseSchema;
  }

  let lastError: unknown = null;

  for (let i = 0; i < candidateModels.length; i += 1) {
    const model = candidateModels[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: params.prompt }] }],
        config,
      });
      const text = response.text?.trim() || "";
      if (!text) return null;
      return { text, modelUsed: model };
    } catch (err) {
      lastError = err;
      const canFallback =
        i < candidateModels.length - 1 &&
        (isQuotaOrRateLimitError(err) || isModelNotFoundError(err));
      if (!canFallback) {
        throw err;
      }
    }
  }

  throw lastError;
}
