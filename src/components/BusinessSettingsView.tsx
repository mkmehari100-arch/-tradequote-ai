"use client";

import { useState } from "react";
import {
  Building2,
  Save,
  Loader2,
  ShieldCheck,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";
import type { BusinessSettingsData } from "@/lib/types";

interface BusinessSettingsViewProps {
  settings: BusinessSettingsData;
  onSettingsSaved: (updated: BusinessSettingsData) => void;
  onNotify: (message: string, type?: "success" | "info" | "error") => void;
}

export function BusinessSettingsView({
  settings,
  onSettingsSaved,
  onNotify,
}: BusinessSettingsViewProps) {
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [vatRegistered, setVatRegistered] = useState(settings.vatRegistered);
  const [vatNumber, setVatNumber] = useState(settings.vatNumber);
  const [defaultTerms, setDefaultTerms] = useState(settings.defaultTerms);
  const [isSaving, setIsSaving] = useState(false);

  const handleRestoreDefaults = () => {
    setCompanyName(DEFAULT_BUSINESS_SETTINGS.companyName);
    setLogoUrl(DEFAULT_BUSINESS_SETTINGS.logoUrl);
    setPhone(DEFAULT_BUSINESS_SETTINGS.phone);
    setEmail(DEFAULT_BUSINESS_SETTINGS.email);
    setVatRegistered(DEFAULT_BUSINESS_SETTINGS.vatRegistered);
    setVatNumber(DEFAULT_BUSINESS_SETTINGS.vatNumber);
    setDefaultTerms(DEFAULT_BUSINESS_SETTINGS.defaultTerms);
    onNotify("Restored UK trade defaults (click Save to persist)", "info");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      onNotify("Company name is required.", "error");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          logoUrl,
          phone,
          email,
          vatRegistered,
          vatNumber,
          defaultTerms,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save settings");
      }

      onSettingsSaved(data);
      onNotify("Business settings saved.", "success");
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not save settings",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Business Settings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Appears on your PDF quotes and controls UK VAT (20%) calculations.
          </p>
        </div>
        <button
          type="button"
          id="btn-restore-uk-defaults"
          onClick={handleRestoreDefaults}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
        >
          <RotateCcw className="h-4 w-4 text-amber-400" />
          Reset UK Defaults
        </button>
      </div>

      {/* Company Identity Card */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg shadow-black/20 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Company Profile
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="input-company-name"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              Company / Trading Name <span className="text-amber-400">*</span>
            </label>
            <input
              id="input-company-name"
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Oakwood Heating & Plumbing Ltd"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div>
            <label
              htmlFor="input-company-phone"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              Business Phone
            </label>
            <input
              id="input-company-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07700 900412"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div>
            <label
              htmlFor="input-company-email"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              Quotes Email
            </label>
            <input
              id="input-company-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="quotes@yourtrade.co.uk"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="input-logo-url"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              Company Logo URL (optional)
            </label>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="Company logo preview"
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <ImageIcon className="h-5 w-5 text-slate-600" />
                )}
              </div>
              <input
                id="input-logo-url"
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://example.co.uk/logo.png"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
            </div>
          </div>
        </div>
      </section>

      {/* UK VAT & Terms Card */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg shadow-black/20 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            UK VAT & Quote Terms
          </h2>
        </div>

        {/* VAT Toggle */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div>
            <p className="text-sm font-semibold text-white">VAT Registered</p>
            <p className="text-xs text-slate-400">
              Automatically add 20% UK Standard Rate VAT to all new quotes.
            </p>
          </div>
          <button
            type="button"
            id="toggle-vat-registered"
            role="switch"
            aria-checked={vatRegistered}
            onClick={() => setVatRegistered((v) => !v)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              vatRegistered ? "bg-amber-500" : "bg-slate-700"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-slate-950 shadow transition-transform ${
                vatRegistered ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {vatRegistered && (
          <div>
            <label
              htmlFor="input-vat-number"
              className="mb-1.5 block text-xs font-medium text-slate-400"
            >
              UK VAT Registration Number
            </label>
            <input
              id="input-vat-number"
              type="text"
              value={vatNumber}
              onChange={(e) => setVatNumber(e.target.value)}
              placeholder="GB 123 4567 89"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="input-default-terms"
            className="mb-1.5 block text-xs font-medium text-slate-400"
          >
            Default Terms & Conditions
          </label>
          <textarea
            id="input-default-terms"
            rows={4}
            value={defaultTerms}
            onChange={(e) => setDefaultTerms(e.target.value)}
            placeholder="Quote validity, deposit terms, payment due date, and workmanship guarantee..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
          />
        </div>
      </section>

      {/* Save Action */}
      <div className="flex justify-end">
        <button
          type="submit"
          id="btn-save-settings"
          disabled={isSaving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.99] disabled:opacity-60 sm:w-auto"
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Business Settings
            </>
          )}
        </button>
      </div>
    </form>
  );
}
