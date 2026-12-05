import { getCurrentUser } from "./auth";
import type { UserProfile } from "./types";

const DEFAULT_ADMIN_EMAIL = "crelvantastudio@proton.me";

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const envAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (envAdmin && normalized === envAdmin) return true;
  return normalized === DEFAULT_ADMIN_EMAIL;
}

export async function requireAdminUser(): Promise<UserProfile | null> {
  const user = await getCurrentUser();
  if (!user || !isAdminEmail(user.email)) return null;
  return user;
}
