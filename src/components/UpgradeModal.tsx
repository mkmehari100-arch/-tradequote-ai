"use client";

import { useState } from "react";
import Link from "next/link";
import {
  X,
  Check,
  Sparkles,
  Crown,
  Loader2,
  Mail,
  ArrowRight,
  Lock,
} from "lucide-react";
import type { UserProfile } from "@/lib/types";

interface UpgradeModalProps {
  mode: "upgrade" | "guest_signup";
  user: UserProfile | null;
  reason?: string;
  onClose: () => void;
  onNotify: (message: string, type?: "success" | "info" | "error") => void;
}

const PRO_BENEFITS = [
  "Unlimited AI voice & text quote generations",
  "Custom company logo upload on every A4 PDF",
  "Full saved quote pipeline & status tracking",
  "1-tap WhatsApp summary & pre-filled email sharing",
  "Priority UK tradesperson support",
];

export function UpgradeModal({
  mode,
  user,
  reason,
  onClose,
  onNotify,
}: UpgradeModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [earlyAccessMsg, setEarlyAccessMsg] = useState<string | null>(null);

  const handleStartCheckout = async () => {
    setIsLoading(true);
    setEarlyAccessMsg(null);
    try {
      const res = await fetch("/api/billing/checkout", { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Could not start checkout.");
      }

      if (data.mode === "stripe" && data.url) {
        window.location.href = data.url;
        return;
      }

      setEarlyAccessMsg(
        data.message ||
          "Stripe billing is in Early Access. Contact us to activate Trade Pro (£49/mo) on your account."
      );
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Upgrade request failed.",
        "error"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const contactHref = `mailto:pro@tradequoteai.co.uk?subject=${encodeURIComponent(
    "Activate Trade Pro (£49/mo) — TradeQuote AI"
  )}&body=${encodeURIComponent(
    `Hi TradeQuote AI team,\n\nPlease activate Trade Pro (£49/mo) on my account:\nAccount Email: ${user?.email || ""}\n\nThanks!`
  )}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === "guest_signup"
          ? "Create a free TradeQuote AI account"
          : "Upgrade to Trade Pro"
      }
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/60">
        <div className="h-1.5 w-full bg-amber-500" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-5 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {mode === "guest_signup" ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  Free Account Required
                </p>
                <h2 className="text-lg font-extrabold text-white">
                  Unlock Your Private Workspace
                </h2>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-300">
              {reason ||
                "Create a free TradeQuote AI account in 15 seconds to save quotes, upload your company logo, and get 3 free AI quotes every month."}
            </p>

            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                3 free AI voice or text quotes per month
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                Save quotes &amp; track Draft / Sent / Accepted jobs
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                Branded A4 PDF downloads &amp; WhatsApp summaries
              </li>
            </ul>

            <div className="flex flex-col gap-2.5 pt-1">
              <Link
                href="/auth?mode=signup"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/auth?mode=login"
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
              >
                Already have an account? Log In
              </Link>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                <Crown className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  Trade Pro Plan
                </p>
                <h2 className="text-lg font-extrabold text-white">
                  Upgrade to Trade Pro — £49/mo
                </h2>
              </div>
            </div>

            {reason && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                {reason}
              </div>
            )}

            <ul className="space-y-2.5 text-sm text-slate-200">
              {PRO_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            {earlyAccessMsg ? (
              <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/80 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Early Access Activation
                </div>
                <p className="text-xs leading-relaxed text-slate-300">
                  {earlyAccessMsg}
                </p>
                <a
                  href={contactHref}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
                >
                  <Mail className="h-4 w-4" />
                  Contact to Activate Pro (£49/mo)
                </a>
              </div>
            ) : (
              <button
                type="button"
                id="btn-upgrade-checkout"
                disabled={isLoading}
                onClick={handleStartCheckout}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening Checkout…
                  </>
                ) : (
                  <>
                    <Crown className="h-4 w-4" />
                    Upgrade to Trade Pro — £49/month
                  </>
                )}
              </button>
            )}

            <p className="text-center text-[11px] text-slate-500">
              Cancel anytime. Built for UK plumbers, electricians, builders &amp; roofers.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
