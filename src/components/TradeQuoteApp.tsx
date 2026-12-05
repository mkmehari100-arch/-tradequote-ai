"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FilePlus2,
  FolderOpen,
  Settings,
  Zap,
  CheckCircle2,
  AlertCircle,
  Info,
  Crown,
  LogOut,
  UserPlus,
  Sparkles,
  X,
} from "lucide-react";
import { NewQuoteView } from "./NewQuoteView";
import { SavedQuotesView } from "./SavedQuotesView";
import { BusinessSettingsView } from "./BusinessSettingsView";
import { QuoteExportModal } from "./QuoteExportModal";
import { UpgradeModal } from "./UpgradeModal";
import {
  FREE_QUOTES_LIMIT,
  GUEST_QUOTES_LIMIT,
  type BusinessSettingsData,
  type GeneratedQuotePayload,
  type QuoteRecord,
  type QuoteStatus,
  type UserProfile,
} from "@/lib/types";

type ActiveTab = "new" | "saved" | "settings";

interface TradeQuoteAppProps {
  initialUser: UserProfile | null;
  isAdmin?: boolean;
  initialGuestUses: number;
  initialSettings: BusinessSettingsData;
  initialQuotes: QuoteRecord[];
}

interface ToastState {
  message: string;
  type: "success" | "info" | "error";
}

export function TradeQuoteApp({
  initialUser,
  isAdmin = false,
  initialGuestUses,
  initialSettings,
  initialQuotes,
}: TradeQuoteAppProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("new");
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [guestUses, setGuestUses] = useState<number>(initialGuestUses);
  const [settings, setSettings] = useState<BusinessSettingsData>(initialSettings);
  const [quotes, setQuotes] = useState<QuoteRecord[]>(initialQuotes);
  const [exportingQuote, setExportingQuote] = useState<QuoteRecord | null>(null);
  const [modalState, setModalState] = useState<{
    mode: "upgrade" | "guest_signup";
    reason?: string;
  } | null>(null);
  const [showUpgradedBanner, setShowUpgradedBanner] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const isGuest = !user;

  const notify = useCallback(
    (message: string, type: "success" | "info" | "error" = "success") => {
      setToast({ message, type });
      window.setTimeout(() => {
        setToast((current) => (current?.message === message ? null : current));
      }, 3600);
    },
    []
  );

  // Detect Stripe checkout return (?upgraded=true) or direct upgrade intent (?upgrade=1)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);

    if (params.get("upgraded") === "true" || params.get("upgraded") === "1") {
      params.delete("upgraded");
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", nextUrl);

      const refreshProfile = async () => {
        setShowUpgradedBanner(true);
        notify("Welcome to Trade Pro! Unlimited AI quotes unlocked.", "success");
        try {
          const res = await fetch("/api/auth/me", { cache: "no-store" });
          if (!res.ok) return null;
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
            return data.user as UserProfile;
          }
        } catch {
          // Ignore transient fetch errors
        }
        return null;
      };

      void Promise.resolve()
        .then(() => refreshProfile())
        .then((refreshed) => {
          if (refreshed && refreshed.plan !== "PRO") {
            window.setTimeout(() => {
              void fetch("/api/auth/me", { cache: "no-store" })
                .then((r) => (r.ok ? r.json() : null))
                .then((d) => {
                  if (d?.user) setUser(d.user);
                  router.refresh();
                })
                .catch(() => {});
            }, 2200);
          } else {
            router.refresh();
          }
        });
    } else if (params.get("upgrade") === "1" && user && user.plan === "FREE") {
      params.delete("upgrade");
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", nextUrl);

      void Promise.resolve().then(() => {
        setModalState({ mode: "upgrade" });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUsageUpdate = (
    usage: NonNullable<GeneratedQuotePayload["usage"]>
  ) => {
    if (usage.isGuest) {
      setGuestUses(usage.used);
    } else if (user) {
      setUser({
        ...user,
        plan: usage.plan === "PRO" ? "PRO" : "FREE",
        freeQuotesUsed: usage.used,
      });
    }
  };

  const handleQuoteCreated = (quote: QuoteRecord, openExport = false) => {
    setQuotes((prev) => [quote, ...prev]);
    setActiveTab("saved");
    if (openExport) {
      setExportingQuote(quote);
    }
    notify(`Saved ${quote.quoteNumber} for ${quote.customerName}`, "success");
  };

  const handleStatusChange = async (id: string, status: QuoteStatus) => {
    try {
      const response = await fetch(`/api/quotes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error("Failed to update status");
      const updated: QuoteRecord = await response.json();
      setQuotes((prev) => prev.map((q) => (q.id === id ? updated : q)));
      notify(`Updated ${updated.quoteNumber} to ${status}`, "success");
    } catch {
      notify("Could not update quote status.", "error");
    }
  };

  const handleDeleteQuote = async (id: string) => {
    try {
      const response = await fetch(`/api/quotes/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete quote");
      setQuotes((prev) => prev.filter((q) => q.id !== id));
      notify("Quote deleted.", "info");
    } catch {
      notify("Could not delete quote.", "error");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: typeof FilePlus2;
    badge?: number;
  }> = [
    { id: "new", label: "New Quote", shortLabel: "New", icon: FilePlus2 },
    {
      id: "saved",
      label: "Saved Quotes",
      shortLabel: "Quotes",
      icon: FolderOpen,
      badge: quotes.length,
    },
    {
      id: "settings",
      label: "Business Settings",
      shortLabel: "Settings",
      icon: Settings,
    },
  ];

  const freeRemaining = user
    ? Math.max(0, FREE_QUOTES_LIMIT - user.freeQuotesUsed)
    : 0;
  const guestRemaining = Math.max(0, GUEST_QUOTES_LIMIT - guestUses);

  return (
    <div className="min-h-screen bg-[#06090F] text-slate-100 flex flex-col">
      {showUpgradedBanner && (
        <div
          id="banner-pro-upgraded"
          className="no-print border-b border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-100 backdrop-blur-md sm:text-sm"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <strong className="font-extrabold text-white">
                  Welcome to Trade Pro!
                </strong>{" "}
                Unlimited AI quotes unlocked. Manage your billing or invoices anytime
                in Business Settings.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowUpgradedBanner(false)}
              aria-label="Dismiss upgrade banner"
              className="rounded-lg p-1 text-emerald-200/80 transition hover:bg-emerald-500/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {isGuest && (
        <div className="no-print border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Live Demo Mode:</strong>{" "}
              <span className="font-mono font-bold text-amber-300">
                {guestRemaining} of {GUEST_QUOTES_LIMIT}
              </span>{" "}
              free guest AI quotes left. No sign-up required to test.
            </span>
            <Link
              href="/auth?mode=signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Free Account
            </Link>
          </div>
        </div>
      )}

      <header className="no-print sticky top-0 z-30 border-b border-slate-800/90 bg-[#06090F]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30">
              <Zap className="h-5 w-5 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-white">
                  TradeQuote <span className="text-amber-400">AI</span>
                </span>
                <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-400 sm:inline-block">
                  UK Trade
                </span>
              </div>
              <p className="max-w-[160px] truncate text-xs text-slate-400 sm:max-w-xs">
                {settings.companyName}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                {user.plan === "PRO" ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
                    <Crown className="h-3.5 w-3.5" />
                    PRO
                  </span>
                ) : (
                  <button
                    type="button"
                    id="btn-header-upgrade"
                    onClick={() =>
                      setModalState({
                        mode: "upgrade",
                        reason: `You have ${freeRemaining} of ${FREE_QUOTES_LIMIT} free AI quotes remaining this month.`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      Free ({freeRemaining}/{FREE_QUOTES_LIMIT}) •
                    </span>{" "}
                    Upgrade
                  </button>
                )}

                <button
                  type="button"
                  id="btn-logout"
                  onClick={handleLogout}
                  title={`Log out (${user.email})`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </>
            ) : (
              <Link
                href="/auth?mode=login"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
              >
                Log In
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="no-print mx-auto flex w-full max-w-6xl flex-1 gap-8 px-4 pt-6 pb-24 sm:px-6 md:pb-10">
        <aside className="hidden w-60 shrink-0 md:block">
          <div className="sticky top-24 space-y-6">
            <nav aria-label="Main navigation" className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`nav-desktop-${item.id}`}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      isActive
                        ? "bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/20"
                        : "text-slate-300 hover:bg-slate-900 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {typeof item.badge === "number" && (
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs ${
                          isActive
                            ? "bg-slate-950/20 text-slate-950"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {isAdmin && (
                <Link
                  href="/admin/growth"
                  id="nav-desktop-growth-agent"
                  className="mt-2 flex w-full items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/15"
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    Growth Agent
                  </span>
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                    Admin
                  </span>
                </Link>
              )}
            </nav>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
              {user ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      {user.plan === "PRO" ? "Trade Pro Plan" : "Starter (Free)"}
                    </span>
                    <span className="font-mono text-amber-400">
                      {user.plan === "PRO"
                        ? "Unlimited"
                        : `${user.freeQuotesUsed}/${FREE_QUOTES_LIMIT}`}
                    </span>
                  </div>
                  {user.plan === "FREE" && (
                    <>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              (user.freeQuotesUsed / FREE_QUOTES_LIMIT) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalState({ mode: "upgrade" })}
                        className="w-full rounded-xl bg-amber-500/15 border border-amber-500/30 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                      >
                        Upgrade to Pro (£49/mo)
                      </button>
                    </>
                  )}
                  <p className="truncate text-[11px] text-slate-500">
                    {user.email}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      Guest Demo
                    </span>
                    <span className="font-mono text-amber-400">
                      {guestUses}/{GUEST_QUOTES_LIMIT} used
                    </span>
                  </div>
                  <Link
                    href="/auth?mode=signup"
                    className="block w-full rounded-xl bg-amber-500 py-2 text-center text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
                  >
                    Create Free Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {activeTab === "new" && (
            <NewQuoteView
              settings={settings}
              isGuest={isGuest}
              onQuoteCreated={handleQuoteCreated}
              onPreviewQuote={setExportingQuote}
              onRequireUpgrade={(reason) =>
                setModalState({ mode: "upgrade", reason })
              }
              onRequireSignup={(reason) =>
                setModalState({ mode: "guest_signup", reason })
              }
              onUsageUpdate={handleUsageUpdate}
              onNotify={notify}
            />
          )}
          {activeTab === "saved" && (
            <SavedQuotesView
              quotes={quotes}
              onStatusChange={handleStatusChange}
              onDeleteQuote={handleDeleteQuote}
              onPreviewQuote={setExportingQuote}
              onNewQuoteClick={() => setActiveTab("new")}
            />
          )}
          {activeTab === "settings" && (
            <BusinessSettingsView
              settings={settings}
              user={user}
              isGuest={isGuest}
              onSettingsSaved={setSettings}
              onOpenUpgrade={() => setModalState({ mode: "upgrade" })}
              onRequireSignup={(reason) =>
                setModalState({ mode: "guest_signup", reason })
              }
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-[#06090F]/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-mobile-${item.id}`}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-3 text-xs font-semibold transition ${
                  isActive
                    ? "text-amber-400"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 h-0.5 w-12 rounded-full bg-amber-400" />
                )}
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[10px] font-bold text-slate-950">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {exportingQuote && (
        <QuoteExportModal
          quote={exportingQuote}
          settings={settings}
          onClose={() => setExportingQuote(null)}
          onNotify={notify}
        />
      )}

      {modalState && (
        <UpgradeModal
          mode={modalState.mode}
          user={user}
          reason={modalState.reason}
          onClose={() => setModalState(null)}
          onNotify={notify}
        />
      )}

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 md:bottom-6"
        >
          <div
            className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl shadow-black/70 backdrop-blur-xl ${
              toast.type === "error"
                ? "border-rose-500/40 bg-[#06090F]/90 text-rose-200"
                : toast.type === "info"
                  ? "border-amber-500/40 bg-[#06090F]/90 text-amber-200"
                  : "border-emerald-500/40 bg-[#06090F]/90 text-emerald-200"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            ) : toast.type === "info" ? (
              <Info className="h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
