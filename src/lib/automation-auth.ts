import crypto from "crypto";

export const LIVE_APP_URL = "https://tradequote-ai-xi.vercel.app";

export function verifyAutomationAuth(request: Request): boolean {
  const expected =
    process.env.AUTOMATION_API_KEY?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    "";
  if (!expected) return false;

  const authHeader = request.headers.get("authorization") || "";
  const expectedHeader = `Bearer ${expected}`;

  const a = Buffer.from(authHeader);
  const b = Buffer.from(expectedHeader);
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("0044") && digits.length >= 14) {
    return `0${digits.slice(4)}`;
  }
  if (digits.startsWith("44") && digits.length >= 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function formatUkPhoneE164(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0044") && digits.length >= 14) {
    return `+44${digits.slice(4)}`;
  }
  if (digits.startsWith("44") && digits.length >= 11) {
    return `+${digits}`;
  }
  if (digits.startsWith("0") && digits.length >= 10) {
    return `+44${digits.slice(1)}`;
  }
  if (digits.length >= 10) {
    return `+${digits}`;
  }
  return "";
}
