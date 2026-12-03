"use client";

import { useRef, useState } from "react";
import {
  Building2,
  Save,
  Loader2,
  ShieldCheck,
  Image as ImageIcon,
  RotateCcw,
  Upload,
  Trash2,
  Palette,
  Check,
  CreditCard,
  Crown,
  ExternalLink,
} from "lucide-react";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";
import {
  FREE_QUOTES_LIMIT,
  PDF_THEMES,
  type BusinessSettingsData,
  type PdfTheme,
  type UserProfile,
} from "@/lib/types";

interface BusinessSettingsViewProps {
  settings: BusinessSettingsData;
  user: UserProfile | null;
  isGuest: boolean;
  onSettingsSaved: (updated: BusinessSettingsData) => void;
  onOpenUpgrade: () => void;
  onRequireSignup: (reason: string) => void;
  onNotify: (message: string, type?: "success" | "info" | "error") => void;
}

async function compressLogoFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Could not read image file."));
    reader.onerror = () => reject(new Error("Image read failed."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image format."));
    el.src = dataUrl;
  });

  const maxDim = 360;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, width, height);

  const isPng = file.type === "image/png";
  return isPng
    ? canvas.toDataURL("image/png")
    : canvas.toDataURL("image/jpeg", 0.85);
}

export function BusinessSettingsView({
  settings,
  user,
  isGuest,
  onSettingsSaved,
  onOpenUpgrade,
  onRequireSignup,
  onNotify,
}: BusinessSettingsViewProps) {
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [vatRegistered, setVatRegistered] = useState(settings.vatRegistered);
  const [vatNumber, setVatNumber] = useState(settings.vatNumber);
  const [defaultTerms, setDefaultTerms] = useState(settings.defaultTerms);
  const [pdfTheme, setPdfTheme] = useState<PdfTheme>(
    settings.pdfTheme || "executive"
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleOpenBillingPortal = async () => {
    setIsOpeningPortal(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Could not open Stripe Billing Portal.");
      }
      window.location.href = data.url;
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Could not open Billing Portal.",
        "error"
      );
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      onNotify("Please select a PNG, JPG, or WebP logo image.", "error");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      onNotify("Logo image must be under 5MB.", "error");
      return;
    }

    setIsUploadingLogo(true);
    try {
      const compressed = await compressLogoFile(file);
      setLogoUrl(compressed);
      onNotify("Logo uploaded and optimised for A4 PDF export.", "success");
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Could not process logo image.",
        "error"
      );
    } finally {
      setIsUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRestoreDefaults = () => {
    setCompanyName(DEFAULT_BUSINESS_SETTINGS.companyName);
    setLogoUrl(DEFAULT_BUSINESS_SETTINGS.logoUrl);
    setPhone(DEFAULT_BUSINESS_SETTINGS.phone);
    setEmail(DEFAULT_BUSINESS_SETTINGS.email);
    setVatRegistered(DEFAULT_BUSINESS_SETTINGS.vatRegistered);
    setVatNumber(DEFAULT_BUSINESS_SETTINGS.vatNumber);
    setDefaultTerms(DEFAULT_BUSINESS_SETTINGS.defaultTerms);
    setPdfTheme(DEFAULT_BUSINESS_SETTINGS.pdfTheme);
    onNotify("Restored UK trade defaults (click Save to apply)", "info");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      onNotify("Company name is required.", "error");
      return;
    }

    if (isGuest) {
      onSettingsSaved({
        ...settings,
        companyName: companyName.trim(),
        logoUrl,
        phone: phone.trim(),
        email: email.trim(),
        vatRegistered,
        vatNumber: vatNumber.trim(),
        defaultTerms: defaultTerms.trim(),
        pdfTheme,
      });
      onNotify("Updated demo settings for this session.", "success");
      onRequireSignup(
        "Your branding is active in this demo session. Create a free account to save your logo and business details permanently."
      );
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
          pdfTheme,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save settings");
      }

      onSettingsSaved(data);
      onNotify("Business settings saved to your account.", "success");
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
            Appears on your branded A4 PDF quotes and controls UK VAT (20%) calculations.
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
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Company Profile &amp; Branding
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

          {/* Custom Company Logo Upload + URL */}
          <div className="sm:col-span-2 space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">
                Company Logo (Renders on A4 PDF Quotes)
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove Logo
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-white/95">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="Company logo preview"
                    className="h-full w-full object-contain p-1.5"
                  />
                ) : (
                  <ImageIcon className="h-6 w-6 text-slate-400" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="input-logo-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    id="btn-upload-logo"
                    disabled={isUploadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    {isUploadingLogo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Upload Logo Image (PNG / JPG)
                  </button>
                  <span className="text-[11px] text-slate-500">
                    Auto-resized for crisp A4 PDF print
                  </span>
                </div>

                <input
                  id="input-logo-url"
                  type="text"
                  value={logoUrl.startsWith("data:image/") ? "" : logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder={
                    logoUrl.startsWith("data:image/")
                      ? "Custom logo image uploaded (or paste an image URL to replace)"
                      : "Or paste a hosted logo URL (https://...)"
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* UK VAT & Terms Card */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            UK VAT &amp; Quote Terms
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
            Default Terms &amp; Conditions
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

      {/* Designer A4 PDF Theme Selector */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              A4 PDF Document Theme
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            3 Designer Presets
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {PDF_THEMES.map((theme) => {
            const isSelected = pdfTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                id={`btn-settings-theme-${theme.id}`}
                onClick={() => setPdfTheme(theme.id)}
                className={`relative rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-amber-400/70 bg-amber-500/10 shadow-md shadow-amber-500/10"
                    : "border-white/[0.08] bg-white/[0.02] hover:border-white/[0.18]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {theme.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="h-4 w-4 rounded-full border border-white/20 shadow-sm"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  {isSelected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-slate-950">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="mt-3 text-xs font-bold text-white">
                  {theme.name}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">
                  {theme.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Subscription & Stripe Billing Card */}
      {user && (
        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Subscription &amp; Billing
              </h2>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold ${
                user.plan === "PRO"
                  ? "border border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border border-white/[0.1] bg-white/[0.04] text-slate-300"
              }`}
            >
              {user.plan === "PRO" && <Crown className="h-3 w-3" />}
              {user.plan === "PRO" ? "TRADE PRO (£49/MO)" : "STARTER (FREE)"}
            </span>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-white/[0.07] bg-[#06090F]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-white">
                {user.plan === "PRO"
                  ? "Unlimited AI Voice & Text Quotes Active"
                  : `${user.freeQuotesUsed} of ${FREE_QUOTES_LIMIT} Free AI Quotes Used`}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {user.plan === "PRO"
                  ? "Update your payment method, download VAT invoices, or manage your subscription via Stripe."
                  : "Upgrade to Trade Pro (£49/month) for unlimited AI quotes, full pipeline, and priority UK support."}
              </p>
            </div>

            {user.plan === "PRO" ? (
              <button
                type="button"
                id="btn-manage-billing-portal"
                disabled={isOpeningPortal}
                onClick={handleOpenBillingPortal}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/[0.12] disabled:opacity-60"
              >
                {isOpeningPortal ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Opening Portal…
                  </>
                ) : (
                  <>
                    Manage Subscription &amp; Invoices
                    <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                id="btn-settings-upgrade-pro"
                onClick={onOpenUpgrade}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm shadow-amber-500/20 transition hover:bg-amber-400"
              >
                <Crown className="h-3.5 w-3.5" />
                Upgrade to Trade Pro (£49/mo)
              </button>
            )}
          </div>
        </section>
      )}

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
              {isGuest ? "Apply to Demo Session" : "Save Business Settings"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
