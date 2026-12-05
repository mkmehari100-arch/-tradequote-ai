"use client";

import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Sparkles,
  Loader2,
  Copy,
  Check,
  Mic,
  Wrench,
  Bolt,
  Home,
  Zap,
  FileOutput,
} from "lucide-react";
import { formatGBP } from "@/lib/defaults";

type VideoTradePreset = "plumber" | "electrician" | "roofer";

interface VideoPresetData {
  id: VideoTradePreset;
  label: string;
  icon: typeof Wrench;
  company: string;
  quoteRef: string;
  vanTranscript: string;
  items: Array<{ cat: string; label: string; price: number }>;
  subtotal: number;
  vat: number;
  total: number;
  hook: string;
  scene2Caption: string;
  scene3Cta: string;
  voiceover: string;
  adCopy: string;
}

const VIDEO_PRESETS: Record<VideoTradePreset, VideoPresetData> = {
  plumber: {
    id: "plumber",
    label: "Manchester Plumber",
    icon: Wrench,
    company: "Stretford Heating & Plumbing Ltd",
    quoteRef: "TQ-2026-0084",
    vanTranscript:
      "Worcester 4000 30kW combi swap in Chorlton, MagnaClean filter, Hive Mini, chemical flush, 2 days labour + £65 survey.",
    items: [
      { cat: "Materials", label: "Worcester 4000 30kW + Filter + Hive", price: 1620 },
      { cat: "Labour", label: "Gas Safe install & flush (2 days)", price: 900 },
      { cat: "Callout", label: "Survey & old boiler disposal", price: 115 },
    ],
    subtotal: 2635,
    vat: 527,
    total: 3162,
    hook: "Stop typing quotes at 9pm.",
    scene2Caption: "AI splits Labour, Materials & 20% UK VAT",
    scene3Cta: "Try 3 Free Quotes Today",
    voiceover:
      "Manchester plumbers — stop typing boiler quotes at 9pm. Speak a 20-second voice note in your van. TradeQuote AI splits your labour, materials, and 20% UK VAT into a branded A4 PDF ready for WhatsApp. Try 3 free quotes today.",
    adCopy:
      "Manchester plumbers & gas engineers: stop losing Sunday nights to quote admin. Speak a 20-sec voice note in your van and send a branded A4 PDF with 20% UK VAT straight to WhatsApp. Try 3 free quotes at TradeQuote AI. #ManchesterPlumber #GasSafe #UKTrades #TradeQuoteAI",
  },
  electrician: {
    id: "electrician",
    label: "UK Electrician",
    icon: Bolt,
    company: "Northern Spark Electrical Ltd",
    quoteRef: "TQ-2026-0142",
    vanTranscript:
      "10-way Hager RCBO board upgrade with SPD + 7kW Zappi EV charger in Sale, 15m SWA armoured run, NICEIC EIC & Part P cert.",
    items: [
      { cat: "Materials", label: "Hager 10-Way RCBO + Zappi 7kW", price: 1095 },
      { cat: "Labour", label: "Install, 15m SWA & NICEIC Part P", price: 540 },
      { cat: "Callout", label: "DNO notification & Ze pre-check", price: 75 },
    ],
    subtotal: 1710,
    vat: 342,
    total: 2052,
    hook: "Still writing quotes after a 10-hour shift?",
    scene2Caption: "Voice memo → RCBOs, Labour & 20% VAT",
    scene3Cta: "Try 3 Free Quotes Today",
    voiceover:
      "UK sparkies — still typing consumer unit quotes at 9pm? Speak a 20-second voice note in the van. TradeQuote AI breaks down your materials, NICEIC testing, and 20% VAT into a sharp A4 PDF ready for WhatsApp. Try 3 free quotes.",
    adCopy:
      "UK electricians: quote consumer units & EV chargers from your van in 20 seconds. Auto-splits materials, labour & 20% UK VAT into a branded A4 PDF. Try 3 free quotes at TradeQuote AI. #UKElectrician #NICEIC #SparkyLife #TradeQuoteAI",
  },
  roofer: {
    id: "roofer",
    label: "Local Roofer",
    icon: Home,
    company: "Trafford Roofing & Leadwork Ltd",
    quoteRef: "TQ-2026-0219",
    vanTranscript:
      "Flat garage roof EPDM rubber replacement in Altrincham, strip old felt, 18mm OSB3 deck, ClassicBond membrane, new trims & waste removal.",
    items: [
      { cat: "Materials", label: "OSB3 18mm Deck, EPDM & Edge Trims", price: 780 },
      { cat: "Labour", label: "Strip felt, re-deck & bond (2 days)", price: 960 },
      { cat: "Other", label: "Scaffold tower & waste disposal", price: 185 },
    ],
    subtotal: 1925,
    vat: 385,
    total: 2310,
    hook: "Quote roofs before you leave the drive.",
    scene2Caption: "AI itemises Materials, Labour & 20% VAT",
    scene3Cta: "Try 3 Free Quotes Today",
    voiceover:
      "Roofers — stop losing jobs because your quote took three days. Speak a 20-second voice note in your van. TradeQuote AI prices your materials, labour, and 20% UK VAT into a branded A4 PDF ready to WhatsApp. Try 3 free quotes today.",
    adCopy:
      "Local roofers: win more jobs by sending a branded A4 PDF quote before you pull off the drive. Speak a 20-sec voice note — TradeQuote AI handles the breakdown & 20% VAT. Try 3 free quotes. #UKRoofers #ManchesterTrades #TradeQuoteAI",
  },
};

export function VideoAdStudio({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [presetKey, setPresetKey] = useState<VideoTradePreset>("plumber");
  const preset = VIDEO_PRESETS[presetKey];

  const [hook, setHook] = useState(preset.hook);
  const [scene2Caption, setScene2Caption] = useState(preset.scene2Caption);
  const [scene3Cta, setScene3Cta] = useState(preset.scene3Cta);
  const [voiceover, setVoiceover] = useState(preset.voiceover);
  const [adCopy, setAdCopy] = useState(preset.adCopy);

  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const speechActiveRef = useRef(false);

  const totalDurationMs = 15000;
  const currentScene: 1 | 2 | 3 =
    elapsedMs < 5000 ? 1 : elapsedMs < 10000 ? 2 : 3;

  // Sync preset text when user switches trade
  const handleSelectPreset = (key: VideoTradePreset) => {
    setPresetKey(key);
    const next = VIDEO_PRESETS[key];
    setHook(next.hook);
    setScene2Caption(next.scene2Caption);
    setScene3Cta(next.scene3Cta);
    setVoiceover(next.voiceover);
    setAdCopy(next.adCopy);
    setElapsedMs(0);
    setIsPlaying(true);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setElapsedMs((prev) => {
        const next = prev + 100;
        if (next >= totalDurationMs) return 0;
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  // Clean up speechSynthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const triggerVoiceover = (scriptText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onNotify("Voiceover preview is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(scriptText);
    const voices = window.speechSynthesis.getVoices();
    const ukVoice =
      voices.find((v) => v.lang.toLowerCase().includes("en-gb")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (ukVoice) utter.voice = ukVoice;
    utter.lang = "en-GB";
    utter.rate = 1.04;
    speechActiveRef.current = true;
    utter.onend = () => {
      speechActiveRef.current = false;
    };
    window.speechSynthesis.speak(utter);
  };

  const handleRestart = () => {
    setElapsedMs(0);
    setIsPlaying(true);
    if (voiceoverEnabled) {
      triggerVoiceover(voiceover);
    }
  };

  const handleToggleVoiceover = () => {
    const next = !voiceoverEnabled;
    setVoiceoverEnabled(next);
    if (next) {
      setElapsedMs(0);
      setIsPlaying(true);
      triggerVoiceover(voiceover);
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleGenerateScript = async () => {
    setIsGeneratingScript(true);
    try {
      const res = await fetch("/api/admin/video-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trade: preset.label }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Script generation failed");

      setHook(data.hook);
      setScene2Caption(data.scene2Caption);
      setScene3Cta(data.scene3Cta);
      setVoiceover(data.voiceover);
      setAdCopy(data.adCopy);
      setElapsedMs(0);
      setIsPlaying(true);
      onNotify(`Generated fresh 15s AI video hook & script for ${preset.label}!`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Could not generate video script."
      );
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const copyValue = async (field: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedField(field);
    onNotify("Copied to clipboard!");
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12 items-start">
      {/* Left: 9:16 Vertical Motion Video Ad Player */}
      <div className="lg:col-span-5 flex flex-col items-center space-y-4">
        <div className="relative w-full max-w-[330px] aspect-[9/16] overflow-hidden rounded-[2rem] border-2 border-white/[0.14] bg-[#06090F] shadow-2xl shadow-black/80 flex flex-col">
          {/* Ambient radial glow inside reel */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.22),transparent_70%)] blur-2xl"
          />

          {/* Top 3-Segment Story Progress Bar */}
          <div className="relative z-10 grid grid-cols-3 gap-1.5 px-4 pt-4">
            {[0, 1, 2].map((seg) => {
              const segStart = seg * 5000;
              const fillPct = Math.max(
                0,
                Math.min(100, ((elapsedMs - segStart) / 5000) * 100)
              );
              return (
                <div
                  key={seg}
                  className="h-1 overflow-hidden rounded-full bg-white/20"
                >
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-100"
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              );
            })}
          </div>

          {/* Reel Brand Top Row */}
          <div className="relative z-10 flex items-center justify-between px-4 pt-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
                <Zap className="h-4 w-4 fill-current" />
              </div>
              <span className="text-xs font-extrabold text-white">
                TradeQuote <span className="text-amber-400">AI</span>
              </span>
            </div>
            <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
              {Math.ceil((elapsedMs + 100) / 1000)}s / 15s
            </span>
          </div>

          {/* Animated 3-Scene Stage */}
          <div className="relative z-10 flex-1 flex flex-col justify-center px-5 py-4">
            {currentScene === 1 && (
              <div className="space-y-5 text-center animate-fade-in">
                <span className="inline-block rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  Scene 1 • 0–5s Hook
                </span>
                <h3 className="text-2xl font-black leading-tight tracking-tight text-white">
                  {hook}
                </h3>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-3 backdrop-blur-md">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-300">
                    <Mic className="h-4 w-4 text-amber-400" />
                    Recording in the van…
                  </div>
                  <div className="flex h-10 items-center justify-center gap-1">
                    {[0.35, 0.9, 0.55, 1, 0.65, 0.85, 0.4, 0.95, 0.5, 0.8].map(
                      (h, i) => (
                        <span
                          key={i}
                          className="voice-bar w-1.5 rounded-full bg-amber-400"
                          style={{
                            height: `${Math.round(h * 34)}px`,
                            animationDelay: `${i * 0.09}s`,
                          }}
                        />
                      )
                    )}
                  </div>
                  <p className="text-[11px] italic leading-snug text-slate-300">
                    &ldquo;{preset.vanTranscript}&rdquo;
                  </p>
                </div>
              </div>
            )}

            {currentScene === 2 && (
              <div className="space-y-4">
                <div className="text-center space-y-2">
                  <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Scene 2 • 5–10s AI Breakdown
                  </span>
                  <h3 className="text-lg font-extrabold leading-snug text-white">
                    {scene2Caption}
                  </h3>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5">
                  {preset.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#06090F]/80 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="block font-mono text-[9px] font-bold uppercase text-amber-400">
                          {item.cat}
                        </span>
                        <span className="block truncate text-slate-200">
                          {item.label}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-white tabular-nums shrink-0">
                        {formatGBP(item.price)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t border-white/10 pt-2 flex items-center justify-between text-xs px-1">
                    <span className="text-slate-400">UK VAT (20%)</span>
                    <span className="font-mono font-bold text-emerald-300">
                      +{formatGBP(preset.vat)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {currentScene === 3 && (
              <div className="space-y-4 text-center">
                <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Scene 3 • 10–15s Branded A4 PDF
                </span>

                <div className="overflow-hidden rounded-xl bg-white text-left text-slate-900 shadow-xl">
                  <div className="h-1.5 bg-amber-500" />
                  <div className="bg-[#0F172A] px-3.5 py-2.5 text-white flex items-center justify-between">
                    <span className="text-[11px] font-extrabold truncate">
                      {preset.company}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-amber-400">
                      {preset.quoteRef}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">
                        Itemised Quote (inc. VAT)
                      </span>
                      <span className="font-mono text-base font-black text-slate-950">
                        {formatGBP(preset.total)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-800">
                      <FileOutput className="h-3.5 w-3.5" />
                      Sent to Customer via WhatsApp ✓
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-amber-500 px-4 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/30">
                  {scene3Cta}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Scene Caption Bar */}
          <div className="relative z-10 border-t border-white/[0.08] bg-black/40 px-4 py-3 text-center">
            <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
              Screen-Record 9:16 • TikTok / Reels / Meta Ads
            </p>
          </div>
        </div>

        {/* Player Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            id="btn-video-play-pause"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            id="btn-video-restart"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.1]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            id="btn-video-voiceover"
            onClick={handleToggleVoiceover}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              voiceoverEnabled
                ? "border-amber-500/50 bg-amber-500/20 text-amber-200"
                : "border-white/[0.1] bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
            }`}
          >
            {voiceoverEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                UK Voiceover On
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Preview UK Voiceover
              </>
            )}
          </button>
        </div>
      </div>

      {/* Right: Trade Preset Picker + Gemini Script Generator + Copyable Scripts */}
      <div className="lg:col-span-7 space-y-5">
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-white">
                15-Second Vertical Video Ad Studio
              </h2>
              <p className="text-xs text-slate-400">
                Pick a UK trade preset or generate a fresh Gemini hook, captions &amp;
                voiceover ready to screen-record for TikTok, Reels &amp; Meta Ads.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(VIDEO_PRESETS) as VideoTradePreset[]).map((key) => {
              const item = VIDEO_PRESETS[key];
              const Icon = item.icon;
              const active = presetKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  id={`btn-video-preset-${key}`}
                  onClick={() => handleSelectPreset(key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-amber-500 text-slate-950"
                      : "border border-white/[0.1] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            id="btn-generate-video-script"
            disabled={isGeneratingScript}
            onClick={handleGenerateScript}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-60"
          >
            {isGeneratingScript ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Fresh 15s Script with Gemini…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate New AI Video Hook &amp; Script
              </>
            )}
          </button>
        </div>

        {/* Voiceover Script Card */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              15-Second UK Voiceover Script
            </h3>
            <button
              type="button"
              onClick={() => copyValue("vo", voiceover)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]"
            >
              {copiedField === "vo" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-amber-400" />
              )}
              Copy Script
            </button>
          </div>
          <p className="rounded-xl border border-white/[0.06] bg-[#06090F]/80 p-3.5 text-sm leading-relaxed text-slate-200">
            {voiceover}
          </p>
        </div>

        {/* Social Ad Caption Card */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Facebook / TikTok / Reels Post Caption
            </h3>
            <button
              type="button"
              onClick={() => copyValue("adcopy", adCopy)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]"
            >
              {copiedField === "adcopy" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-amber-400" />
              )}
              Copy Ad Caption
            </button>
          </div>
          <p className="rounded-xl border border-white/[0.06] bg-[#06090F]/80 p-3.5 text-xs leading-relaxed text-slate-300">
            {adCopy}
          </p>
        </div>
      </div>
    </div>
  );
}
