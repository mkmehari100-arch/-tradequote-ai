import { prisma } from "./prisma";
import { runGeminiContent } from "./gemini";

export type LogSeverity = "INFO" | "WARN" | "ERROR";

export async function logSystemEvent(params: {
  severity: LogSeverity;
  source: string;
  message: string;
  context?: string;
}): Promise<void> {
  try {
    let aiDiagnosis = "";

    if (params.severity === "ERROR") {
      try {
        const result = await runGeminiContent({
          systemInstruction:
            "You are a senior Next.js + Prisma + Stripe + Gemini DevOps engineer. Diagnose production errors concisely in 2-3 plain-English sentences: state the likely root cause and the exact recommended fix.",
          prompt: `Source: ${params.source}\nError message: ${params.message}\n${
            params.context ? `Context: ${params.context}` : ""
          }`,
          temperature: 0.2,
        });
        aiDiagnosis =
          result?.text ||
          "Automatic AI diagnosis unavailable. Check environment variables and recent Vercel function logs.";
      } catch {
        aiDiagnosis =
          "Automatic AI diagnosis skipped due to Gemini API error. Inspect Vercel logs and environment configuration.";
      }
    }

    await prisma.systemLog.create({
      data: {
        severity: params.severity,
        source: params.source.slice(0, 120),
        message: params.message.slice(0, 2000),
        aiDiagnosis: aiDiagnosis.slice(0, 2000),
        resolved: params.severity === "INFO",
      },
    });
  } catch (logErr) {
    console.error("logSystemEvent failed:", logErr);
  }
}
