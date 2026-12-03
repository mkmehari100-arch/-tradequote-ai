import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import type { UserPlan, UserProfile } from "./types";

export const SESSION_COOKIE_NAME = "tq_session";
export const GUEST_USAGE_COOKIE_NAME = "tq_guest_uses";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  return "dev-tradequote-ai-fallback-secret-change-me";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

function encodeSignedToken(data: Record<string, unknown>): string {
  const payloadB64 = Buffer.from(JSON.stringify(data), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

function decodeSignedToken<T>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const json = Buffer.from(payloadB64, "base64url").toString("utf8");
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function createSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  return encodeSignedToken({ uid: userId, exp });
}

export function verifySessionToken(token: string): { uid: string } | null {
  const parsed = decodeSignedToken<{ uid?: string; exp?: number }>(token);
  if (!parsed?.uid || !parsed.exp) return null;
  if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
  return { uid: parsed.uid };
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const verified = verifySessionToken(token);
    if (!verified) return null;

    const user = await prisma.user.findUnique({
      where: { id: verified.uid },
      select: {
        id: true,
        email: true,
        plan: true,
        freeQuotesUsed: true,
        stripeCustomerId: true,
        createdAt: true,
      },
    });

    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      plan: user.plan === "PRO" ? "PRO" : ("FREE" as UserPlan),
      freeQuotesUsed: user.freeQuotesUsed,
      stripeCustomerId: user.stripeCustomerId,
      createdAt: user.createdAt.toISOString(),
    };
  } catch {
    return null;
  }
}

export async function getGuestQuoteCount(): Promise<number> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(GUEST_USAGE_COOKIE_NAME)?.value;
    if (!token) return 0;
    const parsed = decodeSignedToken<{ count?: number }>(token);
    return typeof parsed?.count === "number" && parsed.count >= 0
      ? parsed.count
      : 0;
  } catch {
    return 0;
  }
}

export async function setGuestQuoteCount(count: number): Promise<void> {
  const token = encodeSignedToken({ count });
  const cookieStore = await cookies();
  cookieStore.set(GUEST_USAGE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}
