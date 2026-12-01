"use client";

import { useCallback, useState } from "react";
import {
  FilePlus2,
  FolderOpen,
  Settings,
  Zap,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { NewQuoteView } from "./NewQuoteView";
import { SavedQuotesView } from "./SavedQuotesView";
import { BusinessSettingsView } from "./BusinessSettingsView";
import { QuoteExportModal } from "./QuoteExportModal";
import type {
  BusinessSettingsData,
  QuoteRecord,
  QuoteStatus,
} from "@/lib/types";

type ActiveTab = "new" | "saved" | "settings";

interface QuoteSnapAppProps {
  initialSettings: BusinessSettingsData;
  initialQuotes: QuoteRecord[];
}

interface ToastState {
  message: string;
  type: "success" | "info" | "error";
}

export function QuoteSnapApp({
  initialSettings,
  initialQuotes,
}: QuoteSnapAppProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("new");
  const [settings, setSettings] = useState<BusinessSettingsData>(initialSettings);
  const [quotes, setQuotes] = useState<QuoteRecord[]>(initialQuotes);
  const [exportingQuote, setExportingQuote] = useState<QuoteRecord | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback(
    (message: string, type: "success" | "info" | "error" = "success") => {
      setToast({ message, type });
      window.setTimeout(() => {
        setToast((current) => (current?.message === message ? null : current));
      }, 3600);
    },
    []
  );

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
    { id: "settings", label: "Business Settings", shortLabel: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b1120]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30">
              <Zap className="h-5 w-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-white">
                  QuoteSnap <span className="text-amber-400">AI</span>
                </span>
                <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-400 sm:inline-block">
                  UK Trade
                </span>
              </div>
              <p className="max-w-[190px] truncate text-xs text-slate-400 sm:max-w-xs">
                {settings.companyName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                settings.vatRegistered
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                  : "border-slate-700 bg-slate-800 text-slate-400"
              }`}
            >
              {settings.vatRegistered ? "VAT 20%" : "NO VAT"}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area with Desktop Sidebar */}
      <div className="no-print mx-auto flex w-full max-w-6xl flex-1 gap-8 px-4 pt-6 pb-24 sm:px-6 md:pb-10">
        {/* Desktop Navigation Rail */}
        <aside className="hidden w-60 shrink-0 md:block">
          <nav
            aria-label="Main navigation"
            className="sticky top-24 space-y-1.5"
          >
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
          </nav>
        </aside>

        {/* Active View Panel */}
        <main className="min-w-0 flex-1">
          {activeTab === "new" && (
            <NewQuoteView
              settings={settings}
              onQuoteCreated={handleQuoteCreated}
              onPreviewQuote={setExportingQuote}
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
              onSettingsSaved={setSettings}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-[#0b1120]/95 backdrop-blur-md md:hidden"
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
                  isActive ? "text-amber-400" : "text-slate-400 hover:text-slate-200"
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

      {/* A4 Quote Preview & Export Modal */}
      {exportingQuote && (
        <QuoteExportModal
          quote={exportingQuote}
          settings={settings}
          onClose={() => setExportingQuote(null)}
          onNotify={notify}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 md:bottom-6"
        >
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-xl ${
              toast.type === "error"
                ? "border-rose-500/40 bg-slate-900 text-rose-200"
                : toast.type === "info"
                  ? "border-amber-500/40 bg-slate-900 text-amber-200"
                  : "border-emerald-500/40 bg-slate-900 text-emerald-200"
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
