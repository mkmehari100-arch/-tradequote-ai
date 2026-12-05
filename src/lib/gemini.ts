import { GoogleGenAI, type Schema } from "@google/genai";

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
  const fallbackModel = "gemini-3.1-flash-lite";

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

  let modelUsed = primaryModel;
  let response;

  try {
    response = await ai.models.generateContent({
      model: primaryModel,
      contents: [{ role: "user", parts: [{ text: params.prompt }] }],
      config,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    if (
      primaryModel !== fallbackModel &&
      (errMsg.includes("404") || errMsg.includes("NOT_FOUND"))
    ) {
      modelUsed = fallbackModel;
      response = await ai.models.generateContent({
        model: fallbackModel,
        contents: [{ role: "user", parts: [{ text: params.prompt }] }],
        config,
      });
    } else {
      throw err;
    }
  }

  const text = response.text?.trim() || "";
  if (!text) return null;
  return { text, modelUsed };
}
