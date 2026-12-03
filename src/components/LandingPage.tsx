"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Zap,
  Mic,
  FileOutput,
  MessageSquare,
  Check,
  ArrowRight,
  Wrench,
  Bolt,
  Hammer,
  ShieldCheck,
  Crown,
  ChevronDown,
  Clock,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import { formatGBP } from "@/lib/defaults";
import type { UserProfile } from "@/lib/types";

interface LandingPageProps {
  user: UserProfile | null;
}

type TradePresetKey = "plumber" | "electrician" | "builder";

interface TradePreset {
  id: TradePresetKey;
  label: string;
  icon: typeof Wrench;
  company: string;
  vatNo: string;
  quoteRef: string;
  duration: string;
  customer: string;
  address: string;
  transcript: string;
  jobTitle: string;
  items: Array<{ category: string; desc: string; amount: number }>;
  subtotal: number;
  vat: number;
  total: number;
}

const HERO_PRESETS: Record<TradePresetKey, TradePreset> = {
  plumber: {
    id: "plumber",
    label: "Plumber",
    icon: Wrench,
    company: "Oakwood Heating & Plumbing Ltd",
    vatNo: "GB 384 9201 44",
    quoteRef: "TQ-2026-0041",
    duration: "0:19",
    customer: "Mrs Sarah Jenkins",
    address: "42 Maple Close, Bristol BS8 4RT",
    transcript:
      "Boiler swap for Mrs Jenkins at 42 Maple Close BS8. Replacing old Ideal with a Worcester 4000 30kW combi, MagnaClean filter, Hive Mini stat, chemical flush, 2 days labour plus £65 survey.",
    jobTitle: "Worcester Bosch 4000 30kW Combi Boiler Swap",
    items: [
      {
        category: "Materials",
        desc: "Worcester Bosch 4000 30kW Combi, Flue, MagnaClean & Hive Mini",
        amount: 1620,
      },
      {
        category: "Labour",
        desc: "Gas Safe installation, chemical flush & commissioning (2 days)",
        amount: 900,
      },
      {
        category: "Callout",
        desc: "Site survey, condensate run & old boiler disposal",
        amount: 115,
      },
    ],
    subtotal: 2635,
    vat: 527,
    total: 3162,
  },
  electrician: {
    id: "electrician",
    label: "Electrician",
    icon: Bolt,
    company: "Northern Spark Electrical Ltd",
    vatNo: "GB 912 4408 19",
    quoteRef: "TQ-2026-0118",
    duration: "0:16",
    customer: "Mr Dev Patel",
    address: "14 Oakfield Road, Leeds LS6 3AB",
    transcript:
      "Consumer unit upgrade and 7kW Zappi EV charger for Mr Patel in Leeds LS6. 10-way Hager RCBO board with SPD, 15m SWA cable run to drive, full NICEIC testing and Part P cert.",
    jobTitle: "10-Way RCBO Consumer Unit & 7kW EV Charger Install",
    items: [
      {
        category: "Materials",
        desc: "Hager 10-Way RCBO Board (SPD) & Myenergi Zappi 7kW Charger",
        amount: 1095,
      },
      {
        category: "Labour",
        desc: "Installation, 15m SWA armoured run & NICEIC EIC + Part P cert",
        amount: 540,
      },
      {
        category: "Callout",
        desc: "DNO notification & earth loop impedance pre-check",
        amount: 75,
      },
    ],
    subtotal: 1710,
    vat: 342,
    total: 2052,
  },
  builder: {
    id: "builder",
    label: "Builder",
    icon: Hammer,
    company: "Pennine Build & Joinery Ltd",
    vatNo: "GB 774 3102 88",
    quoteRef: "TQ-2026-0209",
    duration: "0:22",
    customer: "Mr & Mrs Gallagher",
    address: "8 Chorlton Green, Manchester M21 9EN",
    transcript:
      "Media wall and oak alcove shelving for the Gallaghers in Chorlton. Timber stud frame, 12.5mm plasterboard, 2-coat skim, recessed 1500mm electric fire opening, skip bag for waste, 3 days for two lads.",
    jobTitle: "Bespoke Media Wall & Oak Alcove Joinery",
    items: [
      {
        category: "Materials",
        desc: "CLS timber framing, plasterboard, multifinish & solid oak shelves",
        amount: 680,
      },
      {
        category: "Labour",
        desc: "Carpentry framing, first-fix recess & plastering (3 days, 2 trades)",
        amount: 1440,
      },
      {
        category: "Other",
        desc: "Site protection, dust sheets & Hippo waste bag removal",
        amount: 130,
      },
    ],
    subtotal: 2250,
    vat: 450,
    total: 2700,
  },
};

const STEPS = [
  {
    number: "01",
    icon: Mic,
    title: "Speak or Jot on Site",
    description:
      "Record a 20-second voice note in the van or paste rough measurements, parts, and day rates straight from your phone.",
  },
  {
    number: "02",
    icon: Sparkles,
    title: "AI Structures & Prices in GBP",
    description:
      "TradeQuote AI splits Callout, Labour, and Materials cleanly, writes a polite UK scope of work, and calculates 20% VAT.",
  },
  {
    number: "03",
    icon: FileOutput,
    title: "Send Branded A4 PDF in 1 Tap",
    description:
      "Choose from 3 designer A4 PDF themes with your company logo, copy a ready-to-send WhatsApp summary, or email the customer.",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Used to lose every Sunday evening typing Worcester boiler quotes in Word. Now I speak it in the van and WhatsApp a branded A4 PDF before I pull off the drive.",
    author: "Dave Henderson",
    role: "Gas Safe Heating Engineer",
    city: "Bristol",
    metric: "Saves 6+ hrs/week",
  },
  {
    quote:
      "Splits callout, Hager materials, and NICEIC testing cleanly with 20% VAT already worked out. Homeowners accept noticeably faster when the quote looks this sharp.",
    author: "Marcus Thornton",
    role: "NICEIC Approved Electrician",
    city: "Leeds",
    metric: "+22% quote acceptance",
  },
  {
    quote:
      "Turns my messy site pad notes into a proper FMB-style scope of works with clear deposit terms and 30-day validity. Worth ten times the monthly fee.",
    author: "Callum Reid",
    role: "General Builder & Joiner",
    city: "Manchester",
    metric: "Won 3 extra jobs in month 1",
  },
];

const FAQS = [
  {
    q: "Does TradeQuote AI handle both 20% UK VAT and non-VAT sole traders?",
    a: "Yes. Toggle VAT Registered on or off in Business Settings. When enabled, TradeQuote AI calculates net unit prices, adds 20% UK Standard Rate VAT cleanly, and displays your VAT Registration Number on every A4 PDF.",
  },
  {
    q: "Does voice recording work with regional UK accents and van background noise?",
    a: "Yes. Voice notes are processed directly by Gemini's native audio model, which handles regional UK accents, trade jargon (Gas Safe, RCBO, SWA, MagnaClean, EICR, CLS timber), and typical site/van audio reliably.",
  },
  {
    q: "Can I edit quantities, unit prices, and wording before sending to my customer?",
    a: "Always. AI drafts the entire quote in ~2 seconds so you never start from a blank page, and every single field—customer details, scope summary, line items, quantities, and £ unit prices—is 100% editable with live VAT recalculation.",
  },
  {
    q: "Will customers see my own company logo and branding on the PDF?",
    a: "Yes. Upload your PNG or JPG logo in Business Settings (auto-optimised for crisp print), add your phone, email, and payment terms, and choose between 3 designer A4 PDF themes: Executive Slate & Gold, Architectural Minimal White, or Heritage British Navy.",
  },
  {
    q: "How does the Free plan work, and can I cancel Trade Pro anytime?",
    a: "Try 2 quotes immediately in Live Demo mode with no sign-up. Creating a free Starter account gives you 3 AI quotes per month and a private workspace. Upgrade to Trade Pro (£49/month) for unlimited quotes anytime—no lock-in contracts.",
  },
];

export function LandingPage({ user }: LandingPageProps) {
  const [activePreset, setActivePreset] = useState<TradePresetKey>("plumber");
  const [quotesPerWeek, setQuotesPerWeek] = useState(6);
  const [avgJobValue, setAvgJobValue] = useState(1850);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const preset = HERO_PRESETS[activePreset];

  // ROI calculations (35 mins saved per quote, £45/hr trade admin rate, ~15% faster-response win lift on 1 extra job/mo conservative)
  const monthlyQuotes = quotesPerWeek * 4;
  const hoursSavedPerMonth = Math.round((monthlyQuotes * 35) / 60);
  const adminValueSavedMonthly = hoursSavedPerMonth * 45;
  const extraJobsPerYear = Math.max(2, Math.round(quotesPerWeek * 52 * 0.05));
  const projectedAnnualRevenue = extraJobsPerYear * avgJobValue;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#06090F] text-slate-100">
      {/* Subtle Ambient Radial Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.12)_0%,rgba(15,23,42,0.08)_45%,transparent_72%)] blur-2xl"
      />

      {/* Floating Obsidian Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#06090F]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/25 transition group-hover:scale-[1.03]">
              <Zap className="h-5 w-5 fill-current" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">
              TradeQuote <span className="text-amber-400">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-400 md:flex">
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#calculator" className="transition hover:text-white">
              ROI Calculator
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
            <a href="#faq" className="transition hover:text-white">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                href="/app"
                id="btn-nav-open-app"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/auth?mode=login"
                  id="btn-nav-login"
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-300 transition hover:text-white"
                >
                  Log In
                </Link>
                <Link
                  href="/auth?mode=signup"
                  id="btn-nav-signup"
                  className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400"
                >
                  Start Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Flagship Editorial Hero */}
      <section className="relative mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Column: Editorial Headline & CTAs */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              <span>Built for Gas Safe, NICEIC &amp; FMB UK Tradespeople</span>
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl lg:text-[54px]">
              Turn a 20-second voice note into a{" "}
              <span className="font-serif italic font-normal text-amber-300 tracking-normal">
                branded PDF quote
              </span>{" "}
              from your van.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Speak your job details after a site visit. TradeQuote AI itemises
              Labour, Materials, Callout &amp; 20% UK VAT into a designer A4 PDF
              and WhatsApp summary in seconds—no evening admin required.
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Link
                href="/app?demo=1"
                id="btn-hero-live-demo"
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-400 active:scale-[0.99] sm:text-base"
              >
                <Mic className="h-5 w-5" />
                Try Live Demo (No Sign-Up)
              </Link>
              <Link
                href={user ? "/app" : "/auth?mode=signup"}
                id="btn-hero-create-account"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-6 py-4 text-sm font-bold text-white backdrop-blur-md transition hover:border-white/[0.2] hover:bg-white/[0.08] sm:text-base"
              >
                {user ? "Go to Workspace" : "Create Free Account"}
                <ArrowRight className="h-4 w-4 text-amber-400" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" />2 free demo
                quotes — no card needed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-amber-400" />3 designer A4
                PDF themes
              </span>
            </div>
          </div>

          {/* Right Column: Interactive Live Voice Note -> Branded Quote Switcher */}
          <div className="relative lg:col-span-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-3xl bg-[radial-gradient(circle_at_60%_40%,rgba(245,158,11,0.16),transparent_65%)] blur-2xl"
            />
            <div className="glass-panel-elevated relative overflow-hidden rounded-2xl">
              {/* Preset Switcher Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-white/[0.02] px-4 py-3 sm:px-5">
                <div className="flex items-center gap-1.5">
                  {(Object.keys(HERO_PRESETS) as TradePresetKey[]).map((key) => {
                    const item = HERO_PRESETS[key];
                    const Icon = item.icon;
                    const isActive = activePreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        id={`btn-hero-preset-${key}`}
                        onClick={() => setActivePreset(key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          isActive
                            ? "bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30"
                            : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-[11px] font-semibold text-emerald-400">
                  Live Preview
                </span>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {/* Spoken Voice Note Input */}
                <div className="rounded-xl border border-white/[0.08] bg-[#06090F]/80 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-2 font-mono font-semibold text-amber-300">
                      <Mic className="h-3.5 w-3.5 text-amber-400" />
                      Voice Memo ({preset.duration})
                    </span>
                    <div className="flex items-center gap-0.5 h-3.5">
                      {[0.4, 0.9, 0.6, 1, 0.5, 0.85, 0.45, 0.75].map(
                        (height, idx) => (
                          <span
                            key={idx}
                            className="voice-bar w-0.5 rounded-full bg-amber-400/80"
                            style={{
                              height: `${Math.round(height * 14)}px`,
                              animationDelay: `${idx * 0.11}s`,
                            }}
                          />
                        )
                      )}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300 italic">
                    &ldquo;{preset.transcript}&rdquo;
                  </p>
                </div>

                {/* Transformed Branded A4 Quote Preview */}
                <div className="overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl shadow-black/50">
                  <div className="h-1.5 w-full bg-amber-500" />
                  <div className="bg-[#0F172A] px-4 py-3.5 text-white flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold tracking-tight">
                        {preset.company}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400">
                        VAT No: {preset.vatNo}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[11px] font-bold text-amber-400">
                        {preset.quoteRef}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Valid 30 days
                      </p>
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-1 border-b border-slate-100 pb-2">
                      <p className="text-xs font-extrabold text-slate-900">
                        {preset.jobTitle}
                      </p>
                      <span className="text-[11px] text-slate-500">
                        {preset.customer}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      {preset.items.map((row) => (
                        <div
                          key={row.desc}
                          className="flex items-start justify-between gap-3"
                        >
                          <span className="text-slate-700 leading-snug">
                            <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800">
                              {row.category}
                            </span>
                            {row.desc}
                          </span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                            {formatGBP(row.amount)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 border-t border-slate-200 pt-2.5 text-[11px]">
                      <div className="flex justify-between text-slate-500">
                        <span>Subtotal (Net)</span>
                        <span className="font-mono tabular-nums">
                          {formatGBP(preset.subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>UK VAT (20%)</span>
                        <span className="font-mono tabular-nums">
                          {formatGBP(preset.vat)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-bold text-white">
                        <span>GRAND TOTAL</span>
                        <span className="font-mono text-sm text-amber-400 tabular-nums">
                          {formatGBP(preset.total)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sleek UK Trade Trust Strip */}
      <section className="border-y border-white/[0.06] bg-white/[0.015] py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 text-xs font-semibold uppercase tracking-widest text-slate-500 sm:justify-between sm:px-6">
          <span>Gas Safe Ready</span>
          <span className="hidden h-1 w-1 rounded-full bg-slate-700 sm:inline-block" />
          <span>NICEIC &amp; NAPIT Friendly</span>
          <span className="hidden h-1 w-1 rounded-full bg-slate-700 sm:inline-block" />
          <span>FMB Payment Terms</span>
          <span className="hidden h-1 w-1 rounded-full bg-slate-700 sm:inline-block" />
          <span>HMRC 20% VAT Split</span>
          <span className="hidden h-1 w-1 rounded-full bg-slate-700 sm:inline-block" />
          <span>Native GBP (£) Pricing</span>
        </div>
      </section>

      {/* 3-Step Visual Workflow */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
            Workflow
          </p>
          <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            From site walkaround to{" "}
            <span className="font-serif italic font-normal text-amber-300">
              accepted quote
            </span>{" "}
            in under 60 seconds.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="glass-panel rounded-2xl p-6 space-y-4 transition hover:border-white/[0.15]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-600">
                    {step.number}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">{step.title}</h3>
                <p className="text-sm leading-relaxed text-slate-400">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Weekly Quoting Time & Revenue Saved Calculator */}
      <section
        id="calculator"
        className="border-t border-white/[0.06] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="glass-panel-elevated relative overflow-hidden rounded-3xl p-6 sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.14),transparent_70%)] blur-2xl"
            />

            <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
              {/* Sliders */}
              <div className="lg:col-span-6 space-y-7">
                <div>
                  <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
                    UK Trade ROI Calculator
                  </p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    See how much evening admin &amp; revenue you reclaim
                  </h2>
                </div>

                <div className="space-y-6">
                  <div>
                    <div className="mb-2.5 flex items-center justify-between text-sm">
                      <label
                        htmlFor="slider-quotes-week"
                        className="font-medium text-slate-300"
                      >
                        Quotes sent per week
                      </label>
                      <span className="font-mono text-base font-bold text-amber-400 tabular-nums">
                        {quotesPerWeek} quotes / wk
                      </span>
                    </div>
                    <input
                      id="slider-quotes-week"
                      type="range"
                      min={1}
                      max={25}
                      step={1}
                      value={quotesPerWeek}
                      onChange={(e) => setQuotesPerWeek(Number(e.target.value))}
                      className="obsidian-range w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-2.5 flex items-center justify-between text-sm">
                      <label
                        htmlFor="slider-avg-job"
                        className="font-medium text-slate-300"
                      >
                        Average job value (GBP)
                      </label>
                      <span className="font-mono text-base font-bold text-amber-400 tabular-nums">
                        {formatGBP(avgJobValue)}
                      </span>
                    </div>
                    <input
                      id="slider-avg-job"
                      type="range"
                      min={250}
                      max={10000}
                      step={50}
                      value={avgJobValue}
                      onChange={(e) => setAvgJobValue(Number(e.target.value))}
                      className="obsidian-range w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Live Metrics Readout */}
              <div className="lg:col-span-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.08] bg-[#06090F]/80 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <Clock className="h-4 w-4 text-amber-400" />
                    Time Reclaimed
                  </div>
                  <p className="mt-3 font-mono text-3xl font-extrabold text-white tabular-nums">
                    {hoursSavedPerMonth} hrs
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Saved every month (~35 mins/quote)
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#06090F]/80 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <MessageSquare className="h-4 w-4 text-emerald-400" />
                    Admin Time Value
                  </div>
                  <p className="mt-3 font-mono text-3xl font-extrabold text-emerald-400 tabular-nums">
                    {formatGBP(adminValueSavedMonthly)}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Monthly value at £45/hr trade rate
                  </p>
                </div>

                <div className="sm:col-span-2 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                      <TrendingUp className="h-4 w-4" />
                      Projected Extra Annual Revenue
                    </div>
                    <p className="mt-2 font-mono text-3xl font-black text-amber-400 tabular-nums">
                      +{formatGBP(projectedAnnualRevenue)}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">
                      Winning just {extraJobsPerYear} extra jobs/year by quoting
                      first from the van
                    </p>
                  </div>
                  <Link
                    href="/app?demo=1"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
                  >
                    Try Demo Now
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Authentic UK Tradesperson Testimonials */}
      <section className="border-t border-white/[0.06] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              UK Trade Stories
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Trusted across Bristol, Leeds &amp; Manchester
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure
                key={t.author}
                className="glass-panel flex flex-col justify-between gap-6 rounded-2xl p-6"
              >
                <div className="space-y-4">
                  <span className="inline-block rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
                    {t.metric}
                  </span>
                  <blockquote className="text-sm leading-relaxed text-slate-300">
                    &ldquo;{t.quote}&rdquo;
                  </blockquote>
                </div>
                <figcaption className="border-t border-white/[0.06] pt-4">
                  <p className="text-sm font-bold text-white">{t.author}</p>
                  <p className="text-xs text-slate-400">
                    {t.role} • {t.city}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Glassmorphic Pricing Comparison */}
      <section
        id="pricing"
        className="relative border-t border-white/[0.06] py-20 sm:py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-24 h-80 w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.1)_0%,transparent_70%)] blur-2xl"
        />
        <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              Transparent UK Pricing
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Win one extra job and it{" "}
              <span className="font-serif italic font-normal text-amber-300">
                pays for the year.
              </span>
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Start free with 3 AI quotes a month. Upgrade to Trade Pro anytime.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {/* Starter Free */}
            <div className="glass-panel flex flex-col justify-between gap-7 rounded-2xl p-7">
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Starter (Free)
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Test TradeQuote AI on real customer jobs.
                  </p>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-black text-white tabular-nums">
                    £0
                  </span>
                  <span className="text-sm text-slate-400">/month</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />3 AI
                    voice or text quotes / month
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                    Branded A4 PDF quote export
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                    1-tap WhatsApp summary &amp; Email sharing
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                    Automatic 20% UK VAT calculation
                  </li>
                </ul>
              </div>

              <Link
                href={user ? "/app" : "/auth?mode=signup"}
                className="inline-flex w-full items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.05] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/[0.1]"
              >
                {user ? "Open Workspace" : "Start Free Account"}
              </Link>
            </div>

            {/* Trade Pro */}
            <div className="glass-panel-elevated relative flex flex-col justify-between gap-7 rounded-2xl border-amber-500/40 p-7">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-white">Trade Pro</h3>
                    <p className="mt-1 text-sm text-slate-400">
                      For busy tradespeople quoting every week.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold uppercase text-slate-950">
                    <Crown className="h-3.5 w-3.5" />
                    Most Popular
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-black text-amber-400 tabular-nums">
                    £49
                  </span>
                  <span className="text-sm text-slate-400">/month</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-200">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-amber-400" />
                    <strong>Unlimited</strong> AI voice &amp; text quotes
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-amber-400" />3
                    Designer A4 PDF themes + custom logo upload
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-amber-400" />
                    Saved quote pipeline (Draft / Sent / Accepted)
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-amber-400" />
                    Priority UK tradesperson support
                  </li>
                </ul>
              </div>

              <Link
                href={
                  user
                    ? user.plan === "PRO"
                      ? "/app"
                      : "/app?upgrade=1"
                    : "/auth?mode=signup&plan=pro"
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"
              >
                {user?.plan === "PRO"
                  ? "Open Pro Workspace"
                  : "Upgrade to Trade Pro (£49/mo)"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section id="faq" className="border-t border-white/[0.06] py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              Questions
            </p>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-white">
              Frequently asked by UK tradespeople
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="glass-panel overflow-hidden rounded-2xl transition"
                >
                  <button
                    type="button"
                    id={`btn-faq-${idx}`}
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-white transition hover:bg-white/[0.02] sm:text-base"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-amber-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-white/[0.06] px-5 py-4 text-sm leading-relaxed text-slate-400">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Editorial Footer */}
      <footer className="border-t border-white/[0.06] py-10 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-400" />
            <span>© 2026 TradeQuote AI. Crafted for UK tradespeople.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/app?demo=1" className="transition hover:text-white">
              Live Demo
            </Link>
            <Link href="/auth?mode=login" className="transition hover:text-white">
              Log In
            </Link>
            <Link href="/auth?mode=signup" className="transition hover:text-white">
              Sign Up Free
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
