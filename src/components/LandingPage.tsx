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
  Home,
  ShieldCheck,
  Crown,
} from "lucide-react";
import type { UserProfile } from "@/lib/types";

interface LandingPageProps {
  user: UserProfile | null;
}

const STEPS = [
  {
    number: "01",
    icon: Mic,
    title: "Speak or Jot Rough Site Notes",
    description:
      "Record a 20-second voice note in the van or paste rough measurements, parts, and labour days straight from your phone.",
  },
  {
    number: "02",
    icon: Zap,
    title: "AI Itemises & Prices in GBP",
    description:
      "TradeQuote AI structures Callout, Labour, and Materials cleanly, rewrites rough notes into polite UK English, and calculates 20% VAT.",
  },
  {
    number: "03",
    icon: FileOutput,
    title: "Send Branded A4 PDF in 1 Tap",
    description:
      "Download a sharp branded A4 PDF with your company logo, copy a ready-to-send WhatsApp summary, or email the customer immediately.",
  },
];

const TRADES = [
  {
    icon: Wrench,
    trade: "Plumbers & Heating Engineers",
    example: "Combi boiler swaps, unvented cylinders, landlord Gas Safe callouts",
    quote:
      "Used to spend Sunday nights typing up Worcester boiler quotes. Now I speak it in the van and WhatsApp the PDF before I pull off the drive.",
    author: "Dave H. — Heating Engineer, Bristol",
  },
  {
    icon: Bolt,
    trade: "Electricians",
    example: "Consumer unit upgrades, EV chargers, EICR remedials, rewires",
    quote:
      "Splits callout, materials, and NICEIC testing cleanly with 20% VAT already worked out. Customers accept faster when the quote looks sharp.",
    author: "Marcus T. — Approved Electrician, Leeds",
  },
  {
    icon: Hammer,
    trade: "Builders & Joiners",
    example: "Kitchen fits, media walls, structural knock-throughs, extensions",
    quote:
      "Turns my messy site pad notes into a proper scope of works with clear payment terms and 30-day validity.",
    author: "Callum R. — General Builder, Manchester",
  },
  {
    icon: Home,
    trade: "Roofers & Landscapers",
    example: "Flat roof EPDM, ridge repointing, fencing, Indian sandstone patios",
    quote:
      "My logo sits right at the top of the A4 PDF and I can track which quotes are Draft, Sent, or Won from my phone.",
    author: "Liam K. — Roofing Contractor, Surrey",
  },
];

export function LandingPage({ user }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b1120]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30">
              <Zap className="h-5 w-5 fill-current" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">
              TradeQuote <span className="text-amber-400">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#trades" className="transition hover:text-white">
              UK Trades
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                href="/app"
                id="btn-nav-open-app"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
              >
                Open Dashboard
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
                  className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
                >
                  Start Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              Built for UK Tradespeople • GBP (£) &amp; 20% VAT Ready
            </p>

            <h1 className="text-3xl font-black leading-[1.1] tracking-tight text-white sm:text-5xl">
              Turn a 20-second voice note into a branded PDF quote from your van
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Stop losing evenings to spreadsheets and Word docs. Speak your job
              details, let AI split Labour, Materials, Callout &amp; 20% UK VAT,
              and send a sharp A4 PDF or WhatsApp quote before you leave site.
            </p>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Link
                href="/app?demo=1"
                id="btn-hero-live-demo"
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-4 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.99] sm:text-base"
              >
                <Mic className="h-5 w-5" />
                Try Live Demo (No Sign-Up)
              </Link>
              <Link
                href={user ? "/app" : "/auth?mode=signup"}
                id="btn-hero-create-account"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-4 text-sm font-bold text-white transition hover:border-slate-600 hover:bg-slate-800 sm:text-base"
              >
                {user ? "Go to My Workspace" : "Create Free Account"}
                <ArrowRight className="h-4 w-4 text-amber-400" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                2 free demo quotes — no card required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-amber-400" />
                1-tap WhatsApp &amp; A4 PDF export
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/50">
              <div className="border-b border-slate-800 bg-slate-950/90 px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mic className="h-4 w-4 text-amber-400" />
                  <span className="font-mono text-xs font-semibold text-slate-300">
                    Voice Note → TQ-2026-0001
                  </span>
                </div>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                  2.1s AI Draft
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs italic text-slate-300">
                  &ldquo;Boiler swap for Mrs Jenkins, 42 Maple Close BS8 4RT.
                  Worcester 4000 30kW combi, MagnaClean filter, Hive Mini,
                  flush, 2 days labour + £65 survey.&rdquo;
                </div>

                <div className="rounded-xl bg-white p-4 text-slate-900 shadow-inner">
                  <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        Oakwood Heating &amp; Plumbing Ltd
                      </p>
                      <p className="text-[11px] text-slate-500">
                        VAT No: GB 384 9201 44
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[11px] font-bold text-amber-700">
                        TQ-2026-0001
                      </p>
                      <p className="text-[10px] text-slate-500">Valid 30 days</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-700">
                        <strong className="text-amber-700">[Materials]</strong>{" "}
                        Worcester 4000 30kW + Filter + Hive
                      </span>
                      <span className="font-mono font-bold">£1,620.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-700">
                        <strong className="text-amber-700">[Labour]</strong>{" "}
                        Gas Safe install &amp; flush (2 days)
                      </span>
                      <span className="font-mono font-bold">£900.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-700">
                        <strong className="text-sky-700">[Callout]</strong>{" "}
                        Site survey &amp; old unit disposal
                      </span>
                      <span className="font-mono font-bold">£115.00</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">
                    <span>Total inc. 20% VAT</span>
                    <span className="font-mono text-sm text-amber-400">
                      £3,162.00
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="border-t border-slate-800/80 bg-slate-950/50 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              From site walkaround to customer inbox in under 60 seconds
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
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
        </div>
      </section>

      <section id="trades" className="border-t border-slate-800/80 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              Built for UK Trades
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Trusted on site by sole traders &amp; growing teams
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {TRADES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.trade}
                  className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-amber-400">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">
                          {item.trade}
                        </h3>
                        <p className="text-xs text-slate-400">{item.example}</p>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-300">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>
                  <p className="font-mono text-xs text-amber-400/90">
                    {item.author}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="pricing"
        className="border-t border-slate-800/80 bg-slate-950/60 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-amber-400">
              Simple UK Pricing
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              Win one extra job and it pays for the whole year
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Start free with 3 AI quotes a month. Upgrade to Trade Pro anytime.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Starter (Free)
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Try TradeQuote AI on real customer jobs.
                  </p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-4xl font-black text-white">
                    £0
                  </span>
                  <span className="text-sm text-slate-400">/month</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />3 AI
                    voice or text quotes / month
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    Branded A4 PDF quote export
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    1-tap WhatsApp summary &amp; Email sharing
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                    Automatic 20% UK VAT calculation
                  </li>
                </ul>
              </div>

              <Link
                href={user ? "/app" : "/auth?mode=signup"}
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-700 bg-slate-800 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-slate-700"
              >
                {user ? "Open Workspace" : "Start Free Account"}
              </Link>
            </div>

            <div className="relative rounded-2xl border border-amber-500/50 bg-slate-900 p-7 shadow-xl shadow-amber-500/10 flex flex-col justify-between gap-6">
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
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-4xl font-black text-amber-400">
                    £49
                  </span>
                  <span className="text-sm text-slate-400">/month</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-200">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-amber-400 shrink-0" />
                    <strong>Unlimited</strong> AI voice &amp; text quotes
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-amber-400 shrink-0" />
                    Custom company logo upload on A4 PDFs
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-amber-400 shrink-0" />
                    Saved quote pipeline (Draft / Sent / Accepted)
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-amber-400 shrink-0" />
                    Priority UK support
                  </li>
                </ul>
              </div>

              <Link
                href={user ? "/app" : "/auth?mode=signup&plan=pro"}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400"
              >
                Get Started with Trade Pro
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <p>© 2026 TradeQuote AI. Built for UK tradespeople.</p>
          <div className="flex items-center gap-5">
            <Link href="/app?demo=1" className="hover:text-slate-300">
              Live Demo
            </Link>
            <Link href="/auth?mode=login" className="hover:text-slate-300">
              Log In
            </Link>
            <Link href="/auth?mode=signup" className="hover:text-slate-300">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
