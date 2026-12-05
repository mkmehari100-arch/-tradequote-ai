"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Zap,
  ArrowLeft,
  Activity,
  Users,
  Megaphone,
  ShieldAlert,
  Play,
  Loader2,
  Plus,
  Upload,
  Sparkles,
  MessageSquare,
  Copy,
  Check,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  Crown,
  TrendingUp,
  FileText,
  Clock,
  Video,
  Search,
  Send,
  CalendarClock,
  Save,
  ExternalLink,
  Download,
  Webhook,
} from "lucide-react";
import { formatGBP, formatUKDate } from "@/lib/defaults";
import { VideoAdStudio } from "./VideoAdStudio";

export interface AgentConfigData {
  id: string;
  autoDiscoverEnabled: boolean;
  dailyLeadTarget: number;
  preferredSendHourUk: number;
  targetRegions: string;
  targetTrades: string;
  lastDiscoveryRunAt: string | null;
}

export interface GrowthMetrics {
  totalUsers: number;
  proUsers: number;
  mrrGBP: number;
  totalQuotes: number;
  activeLeads: number;
  unresolvedErrors: number;
  lastAgentRun: string | null;
}

export interface LifecycleUserRow {
  id: string;
  email: string;
  plan: string;
  freeQuotesUsed: number;
  lifecycleStage: string;
  lastLifecycleEmailAt: string | null;
  createdAt: string;
}

export interface GrowthLeadRow {
  id: string;
  businessName: string;
  contactName: string;
  trade: string;
  area: string;
  phone: string;
  email: string;
  sourceUrl?: string | null;
  status: string;
  customPitch: string;
  lastContactedAt: string | null;
  createdAt: string;
}

export interface MarketingCampaignRow {
  id: string;
  channel: string;
  headline: string;
  bodyCopy: string;
  targetAudience: string;
  status: string;
  createdAt: string;
}

export interface SystemLogRow {
  id: string;
  severity: string;
  source: string;
  message: string;
  aiDiagnosis: string;
  resolved: boolean;
  createdAt: string;
}

interface GrowthCommandCenterProps {
  adminEmail: string;
  initialAgentConfig: AgentConfigData;
  metrics: GrowthMetrics;
  lifecycleUsers: LifecycleUserRow[];
  initialLeads: GrowthLeadRow[];
  initialCampaigns: MarketingCampaignRow[];
  initialLogs: SystemLogRow[];
}

type AdminTab = "overview" | "leads" | "ads" | "video" | "monitor";

const LEAD_STATUSES = ["NEW", "CONTACTED", "REPLIED", "TRIALING", "PAID"];

const CHANNEL_LABELS: Record<string, string> = {
  FACEBOOK_AD: "Meta / Facebook Ad",
  GOOGLE_AD: "Google Search Ad",
  LOCAL_GROUP: "Local UK Trade Group",
  WHATSAPP_TEMPLATE: "WhatsApp Outreach",
};

function formatUkWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, "").replace(/^\+/, "");
  if (digits.startsWith("0")) {
    return `44${digits.slice(1)}`;
  }
  return digits;
}

function parseCsvLeads(rawCsv: string) {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase();
  const hasHeader =
    firstLower.includes("business") ||
    firstLower.includes("trade") ||
    firstLower.includes("phone");
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines
    .map((line) => {
      const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      return {
        businessName: cols[0] || "",
        contactName: cols[1] || "",
        trade: cols[2] || "Plumber",
        area: cols[3] || "Manchester",
        phone: cols[4] || "",
        email: cols[5] || "",
      };
    })
    .filter((row) => row.businessName.length > 0);
}

function getUkBusinessHoursStatus(): {
  ukTimeLabel: string;
  isWithinHours: boolean;
} {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    const totalMins = hour * 60 + minute;
    const isWithinHours = totalMins >= 8 * 60 && totalMins <= 19 * 60 + 30;
    return {
      ukTimeLabel: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} UK`,
      isWithinHours,
    };
  } catch {
    return { ukTimeLabel: "UK Time", isWithinHours: true };
  }
}

export function GrowthCommandCenter({
  adminEmail,
  initialAgentConfig,
  metrics,
  lifecycleUsers,
  initialLeads,
  initialCampaigns,
  initialLogs,
}: GrowthCommandCenterProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [leads, setLeads] = useState<GrowthLeadRow[]>(initialLeads);
  const [campaigns, setCampaigns] =
    useState<MarketingCampaignRow[]>(initialCampaigns);
  const [logs, setLogs] = useState<SystemLogRow[]>(initialLogs);
  const [agentConfig, setAgentConfig] =
    useState<AgentConfigData>(initialAgentConfig);
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Lead discovery & smart queue state
  const [discoverRegion, setDiscoverRegion] = useState("Stretford");
  const [discoverTrade, setDiscoverTrade] = useState("Plumber");
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [smartQueueActive, setSmartQueueActive] = useState(false);
  const [queueSkippedIds, setQueueSkippedIds] = useState<string[]>([]);

  // Add lead form state
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [trade, setTrade] = useState("Plumber");
  const [area, setArea] = useState("Manchester");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null);

  // CSV Import modal
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [isImportingCsv, setIsImportingCsv] = useState(false);

  // Ad studio state
  const [adFocus, setAdFocus] = useState(
    "Greater Manchester Plumbers, Electricians & Builders"
  );
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [isGeneratingAds, setIsGeneratingAds] = useState(false);

  const ukStatus = getUkBusinessHoursStatus();
  const newQueueLeads = leads.filter(
    (l) => l.status === "NEW" && !queueSkippedIds.includes(l.id)
  );
  const currentQueueLead = newQueueLeads[0] || null;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleCopyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast(`Copied ${label}`);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      showToast("Could not copy to clipboard");
    }
  };

  const handleDownloadMakeBlueprint = () => {
    const blueprint = {
      name: "TradeQuote AI — Daily 08:30 UK Hands-Free Outreach",
      flow: [
        {
          id: 1,
          module: "http:ActionSendData",
          version: 3,
          parameters: {
            handleErrors: false,
            useNewZLibDeCompress: true,
          },
          mapper: {
            url: "https://tradequote-ai-xi.vercel.app/api/automation/dispatch-batch",
            serializeUrl: false,
            method: "post",
            headers: [
              {
                name: "Authorization",
                value: "Bearer PASTE_YOUR_AUTOMATION_API_KEY_OR_CRON_SECRET",
              },
              {
                name: "Content-Type",
                value: "application/json",
              },
            ],
            qs: [],
            bodyType: "raw",
            parseResponse: true,
            contentType: "application/json",
            data: JSON.stringify({
              limit: 5,
              autoDiscoverIfEmpty: true,
            }),
            timeout: 60,
            shareCookies: false,
            ca: "",
            rejectUnauthorized: true,
            followRedirect: true,
            useQuerystring: false,
            gzip: true,
            useMtls: false,
          },
          metadata: {
            designer: { x: 0, y: 0 },
            expect: [],
          },
        },
        {
          id: 2,
          module: "builtin:BasicFeeder",
          version: 1,
          parameters: {},
          mapper: {
            array: "{{1.data.leads}}",
          },
          metadata: {
            designer: { x: 300, y: 0 },
          },
        },
        {
          id: 3,
          module: "util:FunctionSleep",
          version: 1,
          parameters: {},
          mapper: {
            duration: "45",
          },
          metadata: {
            designer: { x: 600, y: 0 },
          },
        },
        {
          id: 4,
          module: "http:ActionSendData",
          version: 3,
          parameters: {
            handleErrors: false,
            useNewZLibDeCompress: true,
          },
          mapper: {
            url: "https://REPLACE_WITH_WHATSAPP_OR_EMAIL_WEBHOOK",
            serializeUrl: false,
            method: "post",
            headers: [
              {
                name: "Content-Type",
                value: "application/json",
              },
            ],
            qs: [],
            bodyType: "raw",
            parseResponse: true,
            contentType: "application/json",
            data: '{"toPhone":"{{2.phoneE164}}","toEmail":"{{2.email}}","businessName":"{{2.businessName}}","message":"{{2.customPitch}}"}',
            timeout: 30,
            shareCookies: false,
            ca: "",
            rejectUnauthorized: true,
            followRedirect: true,
            useQuerystring: false,
            gzip: true,
            useMtls: false,
          },
          metadata: {
            designer: { x: 900, y: 0 },
            notes: [
              {
                content:
                  "Replace Module 4 with WhatsApp Business Cloud (Send a Message) or Gmail/Resend Email using {{2.phoneE164}}, {{2.email}}, and {{2.customPitch}}.",
              },
            ],
          },
        },
      ],
      metadata: {
        instant: false,
        version: 1,
        scenario: {
          roundtrips: 1,
          maxErrors: 3,
          autoCommit: true,
          autoCommitTriggerLast: true,
          sequential: true,
          confidential: false,
          dataloss: false,
          dlq: false,
          freshVariables: false,
          scheduling: {
            type: "daily",
            time: "08:30",
            timezone: "Europe/London",
          },
        },
        designer: {
          orphans: [],
        },
        zone: "eu2.make.com",
      },
    };

    const blob = new Blob([JSON.stringify(blueprint, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "tradequote-ai-make-blueprint.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Downloaded Make.com Blueprint (.json)");
  };

  const handleSaveAgentConfig = async () => {
    setIsSavingConfig(true);
    try {
      const res = await fetch("/api/admin/agent-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(agentConfig),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save schedule");
      setAgentConfig(data);
      showToast("Saved Agent Schedule & Discovery Targets.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save schedule");
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleDiscoverLeadsNow = async () => {
    setIsDiscovering(true);
    try {
      const res = await fetch("/api/admin/discover-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          region: discoverRegion,
          trade: discoverTrade,
          limit: Math.min(agentConfig.dailyLeadTarget, 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lead discovery failed");
      if (Array.isArray(data.leads) && data.leads.length > 0) {
        setLeads((prev) => [...data.leads, ...prev]);
      }
      if (data.warning) {
        showToast(data.warning);
      } else {
        showToast(
          `Discovered ${data.discovered} new ${data.trade} lead(s) in ${data.region}${
            data.skippedDuplicates > 0
              ? ` (${data.skippedDuplicates} duplicates skipped)`
              : ""
          }.`
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not discover leads"
      );
    } finally {
      setIsDiscovering(false);
    }
  };

  const copyText = async (id: string, text: string, label: string) => {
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
    setCopiedId(id);
    showToast(`Copied ${label}`);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRunGrowthAgent = async () => {
    setIsRunningAgent(true);
    try {
      const res = await fetch("/api/cron/growth-agent", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Agent run failed");
      showToast(
        `Agent run complete: ${data.summary.nudgedFirstQuote} nudges, ${data.summary.upgradeOffersQueued} upgrade offers, ${data.summary.campaignsGenerated} new ads.`
      );
      router.refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not trigger Growth Agent"
      );
    } finally {
      setIsRunningAgent(false);
    }
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) return;
    setIsAddingLead(true);
    try {
      const res = await fetch("/api/admin/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          contactName,
          trade,
          area,
          phone,
          email,
          autoPitch: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add lead");
      setLeads((prev) => [data, ...prev]);
      setBusinessName("");
      setContactName("");
      setPhone("");
      setEmail("");
      showToast(`Added ${data.businessName} with AI-generated pitch.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add lead");
    } finally {
      setIsAddingLead(false);
    }
  };

  const handleImportCsv = async () => {
    const parsed = parseCsvLeads(csvText);
    if (parsed.length === 0) {
      showToast("Paste at least one row: Business, Contact, Trade, Area, Phone, Email");
      return;
    }
    setIsImportingCsv(true);
    try {
      const res = await fetch("/api/admin/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads: parsed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CSV import failed");
      setLeads((prev) => [...data.leads, ...prev]);
      setCsvText("");
      setShowCsvModal(false);
      showToast(`Imported ${data.imported} UK trade leads.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "CSV import failed");
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleLeadStatus = async (id: string, status: string) => {
    setBusyLeadId(id);
    try {
      const res = await fetch(`/api/admin/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Status update failed");
      const updated = await res.json();
      setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));
      showToast(`Updated ${updated.businessName} to ${status}`);
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleRegeneratePitch = async (id: string) => {
    setBusyLeadId(id);
    try {
      const res = await fetch(`/api/admin/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regeneratePitch: true }),
      });
      if (!res.ok) throw new Error("Pitch generation failed");
      const updated = await res.json();
      setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));
      showToast(`Generated tailored AI pitch for ${updated.businessName}`);
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleDeleteLead = async (id: string) => {
    setBusyLeadId(id);
    try {
      const res = await fetch(`/api/admin/leads/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setLeads((prev) => prev.filter((l) => l.id !== id));
      showToast("Lead removed.");
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleGenerateAds = async () => {
    setIsGeneratingAds(true);
    try {
      const res = await fetch("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ focus: adFocus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ad generation failed");
      setCampaigns((prev) => [...data, ...prev]);
      showToast(`Generated ${data.length} fresh UK trade ad creatives.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Ad generation failed");
    } finally {
      setIsGeneratingAds(false);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    const res = await fetch(`/api/admin/campaigns?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      showToast("Campaign removed.");
    }
  };

  const handleToggleLogResolved = async (id: string, resolved: boolean) => {
    const res = await fetch(`/api/admin/logs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolved }),
    });
    if (res.ok) {
      const updated = await res.json();
      setLogs((prev) => prev.map((l) => (l.id === id ? updated : l)));
      showToast(resolved ? "Marked log resolved." : "Reopened log.");
    }
  };

  const filteredCampaigns =
    channelFilter === "ALL"
      ? campaigns
      : campaigns.filter((c) => c.channel === channelFilter);

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Activity;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview & Revenue", icon: Activity },
    { id: "leads", label: "AI Lead Pipeline", icon: Users, badge: leads.length },
    {
      id: "ads",
      label: "AI Ad Studio",
      icon: Megaphone,
      badge: campaigns.length,
    },
    {
      id: "video",
      label: "Video Ad Studio",
      icon: Video,
    },
    {
      id: "monitor",
      label: "System Monitor",
      icon: ShieldAlert,
      badge: logs.filter((l) => l.severity === "ERROR" && !l.resolved).length,
    },
  ];

  return (
    <div className="min-h-screen bg-[#06090F] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#06090F]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              App
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
                <Zap className="h-4 w-4 fill-current" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-white">
                  TradeQuote <span className="text-amber-400">Growth Agent</span>
                </p>
                <p className="hidden font-mono text-[10px] text-slate-400 sm:block">
                  Founder Command Center • {adminEmail}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            id="btn-run-growth-agent"
            disabled={isRunningAgent}
            onClick={handleRunGrowthAgent}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-60 sm:text-sm"
          >
            {isRunningAgent ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            Run Growth Agent Now
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* 4-Tab Bar */}
        <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                id={`tab-admin-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/20"
                    : "border border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      active
                        ? "bg-slate-950/20 text-slate-950"
                        : tab.id === "monitor"
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-white/[0.08] text-slate-300"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: Overview & Revenue Pulse */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="glass-panel-elevated rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-amber-400">
                  <span>Monthly Recurring Revenue</span>
                  <TrendingUp className="h-4 w-4" />
                </div>
                <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                  {formatGBP(metrics.mrrGBP)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {metrics.proUsers} Paid Trade Pro (£49/mo) subscriber
                  {metrics.proUsers === 1 ? "" : "s"}
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Total Accounts</span>
                  <Users className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                  {metrics.totalUsers}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {metrics.proUsers} PRO • {metrics.totalUsers - metrics.proUsers}{" "}
                  Starter Free
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Quotes Generated</span>
                  <FileText className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                  {metrics.totalQuotes}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Saved UK trade quotes in PostgreSQL
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Active Outreach Leads</span>
                  <Crown className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                  {leads.length}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {leads.filter((l) => l.status === "PAID").length} converted to
                  Paid
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Ready Ad Creatives</span>
                  <Megaphone className="h-4 w-4 text-sky-400" />
                </div>
                <p className="mt-3 font-mono text-3xl font-black text-white tabular-nums">
                  {campaigns.length}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Auto-replenished daily at 08:00 UTC
                </p>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Last Agent Heartbeat</span>
                  <Clock className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-3 font-mono text-lg font-bold text-emerald-300">
                  {metrics.lastAgentRun
                    ? formatUKDate(metrics.lastAgentRun)
                    : "Ready"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {metrics.unresolvedErrors === 0
                    ? "All systems healthy (0 open errors)"
                    : `${metrics.unresolvedErrors} unresolved error(s)`}
                </p>
              </div>
            </div>

            {/* Agent Schedule & Targets Card */}
            <section className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-amber-400" />
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Agent Schedule &amp; Discovery Targets
                    </h2>
                    <p className="text-xs text-slate-400">
                      Controls autonomous daily lead discovery (08:00 UTC Vercel Cron)
                      and UK outreach timing.
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold ${
                    ukStatus.isWithinHours
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {ukStatus.ukTimeLabel} •{" "}
                  {ukStatus.isWithinHours
                    ? "UK Business Hours (08:00–19:30)"
                    : "Outside UK Send Window"}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {/* Auto-Discover Toggle */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#06090F]/70 p-3.5">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Auto-Lead Discovery
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Find UK trades daily
                    </p>
                  </div>
                  <button
                    type="button"
                    id="toggle-auto-discover"
                    role="switch"
                    aria-checked={agentConfig.autoDiscoverEnabled}
                    onClick={() =>
                      setAgentConfig((prev) => ({
                        ...prev,
                        autoDiscoverEnabled: !prev.autoDiscoverEnabled,
                      }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      agentConfig.autoDiscoverEnabled
                        ? "bg-amber-500"
                        : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-slate-950 transition-transform ${
                        agentConfig.autoDiscoverEnabled
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {/* Daily Lead Target */}
                <div className="rounded-xl border border-white/[0.08] bg-[#06090F]/70 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-white">
                    Daily Lead Target
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[5, 10, 20].map((target) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() =>
                          setAgentConfig((prev) => ({
                            ...prev,
                            dailyLeadTarget: target,
                          }))
                        }
                        className={`rounded-lg py-1.5 font-mono text-xs font-bold transition ${
                          agentConfig.dailyLeadTarget === target
                            ? "bg-amber-500 text-slate-950"
                            : "border border-white/[0.08] bg-white/[0.03] text-slate-300 hover:text-white"
                        }`}
                      >
                        {target}/day
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preferred UK Outreach Hour */}
                <div className="rounded-xl border border-white/[0.08] bg-[#06090F]/70 p-3.5 space-y-2">
                  <label
                    htmlFor="select-uk-send-hour"
                    className="block text-xs font-bold text-white"
                  >
                    Preferred UK Outreach Hour
                  </label>
                  <select
                    id="select-uk-send-hour"
                    value={agentConfig.preferredSendHourUk}
                    onChange={(e) =>
                      setAgentConfig((prev) => ({
                        ...prev,
                        preferredSendHourUk: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-white/[0.1] bg-[#06090F] px-2.5 py-1.5 font-mono text-xs font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                  >
                    <option value={8}>08:00 UK (Morning Van Window)</option>
                    <option value={9}>09:00 UK</option>
                    <option value={12}>12:00 UK (Lunch Break)</option>
                    <option value={17}>17:00 UK (End of Site Day)</option>
                    <option value={19}>19:00 UK (Evening Admin)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Target UK Regions (comma-separated rotation)
                  </label>
                  <input
                    type="text"
                    value={agentConfig.targetRegions}
                    onChange={(e) =>
                      setAgentConfig((prev) => ({
                        ...prev,
                        targetRegions: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Target UK Trades (comma-separated rotation)
                  </label>
                  <input
                    type="text"
                    value={agentConfig.targetTrades}
                    onChange={(e) =>
                      setAgentConfig((prev) => ({
                        ...prev,
                        targetTrades: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="font-mono text-[11px] text-slate-500">
                  {agentConfig.lastDiscoveryRunAt
                    ? `Last lead discovery: ${formatUKDate(agentConfig.lastDiscoveryRunAt)}`
                    : "Discovery ready to run"}
                </p>
                <button
                  type="button"
                  id="btn-save-agent-config"
                  disabled={isSavingConfig}
                  onClick={handleSaveAgentConfig}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                >
                  {isSavingConfig ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Schedule
                </button>
              </div>
            </section>

            {/* Lifecycle Retention Queue */}
            <section className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Autonomous Lifecycle Retention Queue
                  </h2>
                  <p className="text-xs text-slate-400">
                    Users automatically tagged by the Growth Agent for first-quote
                    nudges or Trade Pro (£49/mo) upgrade offers.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.08] text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 pr-4">User Email</th>
                      <th className="py-2.5 pr-4">Plan</th>
                      <th className="py-2.5 pr-4 text-right">Quotes Used</th>
                      <th className="py-2.5 pr-4">Lifecycle Stage</th>
                      <th className="py-2.5 text-right">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-slate-200">
                    {lifecycleUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-4 font-medium text-white">
                          {u.email}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              u.plan === "PRO"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-white/[0.06] text-slate-300"
                            }`}
                          >
                            {u.plan}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">
                          {u.freeQuotesUsed}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              u.lifecycleStage === "UPGRADE_OFFER"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : u.lifecycleStage === "NUDGE_FIRST_QUOTE"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            {u.lifecycleStage}
                          </span>
                        </td>
                        <td className="py-3 text-right font-mono text-slate-400">
                          {formatUKDate(u.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Make.com Hands-Free Automation Bridge */}
            <section className="glass-panel-elevated rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    <Webhook className="h-3 w-3" />
                    Phase 10 • Hands-Free Bridge
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold text-white">
                    Make.com Hands-Free Automation Bridge
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Connect Make.com to dispatch daily outreach batches at 08:30 UK, auto-reply to inbound WhatsApp/email leads, and email your 24h digest to{" "}
                    <span className="font-mono text-slate-300">crelvantastudio@proton.me</span>. Authenticate requests with{" "}
                    <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
                      Authorization: Bearer &lt;AUTOMATION_API_KEY&gt;
                    </code>
                    .
                  </p>
                </div>

                <button
                  type="button"
                  id="btn-download-make-blueprint"
                  onClick={handleDownloadMakeBlueprint}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"
                >
                  <Download className="h-4 w-4" />
                  Download Make.com Blueprint (.json)
                </button>
              </div>

              <div className="grid gap-3">
                {[
                  {
                    id: "endpoint-dispatch",
                    method: "POST",
                    label: "Dispatch Daily Outreach Batch",
                    url: "https://tradequote-ai-xi.vercel.app/api/automation/dispatch-batch",
                    desc: "Returns up to 15 NEW leads (with E.164 phone + customPitch) for Make.com Iterator & marks them CONTACTED.",
                  },
                  {
                    id: "endpoint-reply",
                    method: "POST",
                    label: "AI Inbound Reply Handler",
                    url: "https://tradequote-ai-xi.vercel.app/api/automation/handle-reply",
                    desc: "Generates a TradeQuote AI UK sales reply with live app link & flags needsHuman for calls/enterprise requests.",
                  },
                  {
                    id: "endpoint-digest",
                    method: "GET",
                    label: "24h Founder Daily Digest",
                    url: "https://tradequote-ai-xi.vercel.app/api/automation/daily-digest",
                    desc: "Returns 24h signups, PRO users, GBP MRR, leads contacted, replies & open errors as JSON + formatted digestText.",
                  },
                ].map((ep) => (
                  <div
                    key={ep.id}
                    className="flex flex-col gap-2.5 rounded-xl border border-white/[0.08] bg-[#06090F]/80 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            ep.method === "POST"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {ep.method}
                        </span>
                        <span className="text-xs font-semibold text-white">
                          {ep.label}
                        </span>
                      </div>
                      <p className="truncate font-mono text-[11px] text-slate-300">
                        {ep.url}
                      </p>
                      <p className="text-[11px] text-slate-400">{ep.desc}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyText(ep.id, ep.url, ep.label)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.08]"
                    >
                      {copiedId === ep.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy URL
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: AI Lead Pipeline & 1-Click Outreach */}
        {activeTab === "leads" && (
          <div className="space-y-6">
            {/* Autonomous Lead Discovery + Smart Send Queue Bar */}
            <section className="glass-panel-elevated rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                    Autonomous UK Lead Discovery (Live Google Search)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Searches public UK listings for independent sole traders,
                    deduplicates, and writes custom WhatsApp pitches.
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-toggle-smart-queue"
                  onClick={() => setSmartQueueActive((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    smartQueueActive
                      ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
                      : "border-white/[0.12] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"
                  }`}
                >
                  <Send className="h-3.5 w-3.5 text-amber-400" />
                  Smart Send Queue ({newQueueLeads.length} NEW)
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  aria-label="Discovery region"
                  value={discoverRegion}
                  onChange={(e) => setDiscoverRegion(e.target.value)}
                  className="rounded-xl border border-white/[0.1] bg-[#06090F] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {agentConfig.targetRegions
                    .split(",")
                    .map((r) => r.trim())
                    .filter(Boolean)
                    .map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                </select>

                <select
                  aria-label="Discovery trade"
                  value={discoverTrade}
                  onChange={(e) => setDiscoverTrade(e.target.value)}
                  className="rounded-xl border border-white/[0.1] bg-[#06090F] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {agentConfig.targetTrades
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                </select>

                <button
                  type="button"
                  id="btn-discover-leads-now"
                  disabled={isDiscovering}
                  onClick={handleDiscoverLeadsNow}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-60"
                >
                  {isDiscovering ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Searching UK Listings…
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      Discover Leads Now
                    </>
                  )}
                </button>
              </div>

              {/* Smart Send Queue Interactive Stepper */}
              {smartQueueActive && (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.06] p-4 space-y-3">
                  {currentQueueLead ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                          Smart Queue • {newQueueLeads.length} NEW Lead
                          {newQueueLeads.length === 1 ? "" : "s"} Ready
                        </span>
                        <span className="font-mono text-xs text-slate-300">
                          {currentQueueLead.trade} • {currentQueueLead.area}
                        </span>
                      </div>

                      <div>
                        <p className="text-base font-extrabold text-white">
                          {currentQueueLead.businessName}
                        </p>
                        <p className="text-xs text-slate-300">
                          {[
                            currentQueueLead.contactName,
                            currentQueueLead.phone,
                            currentQueueLead.email,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      </div>

                      <p className="whitespace-pre-line rounded-xl border border-white/[0.08] bg-[#06090F]/80 p-3 text-xs leading-relaxed text-slate-200">
                        {currentQueueLead.customPitch ||
                          `Hi ${currentQueueLead.contactName || currentQueueLead.businessName}, saw your ${currentQueueLead.trade.toLowerCase()} work around ${currentQueueLead.area} — quick one from Manchester. We built a 20-second voice-to-PDF quote app for UK trades with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\nhttps://tradequote-ai-xi.vercel.app\n\nCheers,\nTradeQuote AI Team`}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          id="btn-queue-send-next"
                          href={
                            formatUkWhatsAppNumber(currentQueueLead.phone)
                              ? `https://wa.me/${formatUkWhatsAppNumber(
                                  currentQueueLead.phone
                                )}?text=${encodeURIComponent(
                                  currentQueueLead.customPitch ||
                                    `Hi ${currentQueueLead.contactName || currentQueueLead.businessName}, saw your ${currentQueueLead.trade.toLowerCase()} work around ${currentQueueLead.area} — quick one from Manchester. We built a 20-second voice-to-PDF quote app for UK trades with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\nhttps://tradequote-ai-xi.vercel.app\n\nCheers,\nTradeQuote AI Team`
                                )}`
                              : `https://wa.me/?text=${encodeURIComponent(
                                  currentQueueLead.customPitch ||
                                    `Hi ${currentQueueLead.contactName || currentQueueLead.businessName}, saw your ${currentQueueLead.trade.toLowerCase()} work around ${currentQueueLead.area} — quick one from Manchester. We built a 20-second voice-to-PDF quote app for UK trades with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\nhttps://tradequote-ai-xi.vercel.app\n\nCheers,\nTradeQuote AI Team`
                                )}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            void handleLeadStatus(
                              currentQueueLead.id,
                              "CONTACTED"
                            );
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 sm:flex-initial"
                        >
                          <MessageSquare className="h-4 w-4" />
                          Open WhatsApp &amp; Mark Contacted →
                        </a>

                        <button
                          type="button"
                          onClick={() =>
                            setQueueSkippedIds((prev) => [
                              ...prev,
                              currentQueueLead.id,
                            ])
                          }
                          className="rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.1]"
                        >
                          Skip for Now
                        </button>

                        {currentQueueLead.sourceUrl && (
                          <a
                            href={currentQueueLead.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:underline"
                          >
                            Source
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
                      <span>
                        All NEW leads in the queue have been contacted! Click{" "}
                        <strong>Discover Leads Now</strong> to pull fresh UK
                        trades.
                      </span>
                      {queueSkippedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setQueueSkippedIds([])}
                          className="underline text-amber-300"
                        >
                          Reset skipped ({queueSkippedIds.length})
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Add Lead Form + CSV Import Button */}
            <form
              onSubmit={handleAddLead}
              className="glass-panel rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
                  Add Local UK Trade Lead (Auto-Writes AI Pitch)
                </h2>
                <button
                  type="button"
                  id="btn-open-csv-modal"
                  onClick={() => setShowCsvModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import CSV
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Business Name (e.g. Didsbury Heating Ltd)"
                  className="rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contact Name (e.g. Dave)"
                  className="rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={trade}
                  onChange={(e) => setTrade(e.target.value)}
                  placeholder="Trade (Plumber, Electrician, Builder)"
                  className="rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Area (e.g. Manchester)"
                  className="rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="UK Mobile (e.g. 07700 900123)"
                  className="rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAddingLead}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                >
                  {isAddingLead ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add Lead &amp; Generate AI Pitch
                </button>
              </div>
            </form>

            {/* Leads List */}
            {leads.length === 0 ? (
              <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
                No leads in pipeline yet. Add a local Manchester/UK tradesperson
                above or click <strong>Import CSV</strong>.
              </div>
            ) : (
              <div className="space-y-3">
                {leads.map((lead) => {
                  const waPhone = formatUkWhatsAppNumber(lead.phone);
                  const pitchText =
                    lead.customPitch ||
                    `Hi ${lead.contactName || lead.businessName}, saw your ${lead.trade.toLowerCase()} work around ${lead.area} — quick one from Manchester. We built a 20-second voice-to-PDF quote app for UK trades with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\nhttps://tradequote-ai-xi.vercel.app\n\nCheers,\nTradeQuote AI Team`;
                  const waHref = waPhone
                    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(pitchText)}`
                    : `https://wa.me/?text=${encodeURIComponent(pitchText)}`;

                  return (
                    <article
                      key={lead.id}
                      className="glass-panel rounded-2xl p-5 space-y-3.5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-white">
                              {lead.businessName}
                            </h3>
                            <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                              {lead.trade} • {lead.area}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {[lead.contactName, lead.phone, lead.email]
                              .filter(Boolean)
                              .join("  •  ") || "No contact details added"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Status for ${lead.businessName}`}
                            disabled={busyLeadId === lead.id}
                            value={lead.status}
                            onChange={(e) =>
                              handleLeadStatus(lead.id, e.target.value)
                            }
                            className="rounded-lg border border-white/[0.12] bg-[#06090F] px-2.5 py-1.5 font-mono text-xs font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                          >
                            {LEAD_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead.id)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/[0.06] bg-[#06090F]/80 p-3.5 text-xs leading-relaxed text-slate-300">
                        {lead.customPitch || (
                          <span className="italic text-slate-500">
                            No AI pitch generated yet — click &ldquo;AI Write
                            Pitch&rdquo; below.
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            if (lead.status === "NEW") {
                              void handleLeadStatus(lead.id, "CONTACTED");
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Open in WhatsApp
                        </a>

                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              `email-${lead.id}`,
                              `Subject: Quick 20-second quote tool for ${lead.businessName}\n\n${pitchText}`,
                              "email pitch"
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.1]"
                        >
                          {copiedId === `email-${lead.id}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-amber-400" />
                          )}
                          Copy Email
                        </button>

                        <button
                          type="button"
                          disabled={busyLeadId === lead.id}
                          onClick={() => handleRegeneratePitch(lead.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
                        >
                          {busyLeadId === lead.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {lead.customPitch ? "Rewrite AI Pitch" : "AI Write Pitch"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AI Ad & Content Studio */}
        {activeTab === "ads" && (
          <div className="space-y-6">
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={adFocus}
                  onChange={(e) => setAdFocus(e.target.value)}
                  placeholder="Target trade & UK city (e.g. Leeds Electricians & EV Installers)"
                  className="flex-1 rounded-xl border border-white/[0.1] bg-[#06090F]/80 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  id="btn-generate-ads"
                  disabled={isGeneratingAds}
                  onClick={handleGenerateAds}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                >
                  {isGeneratingAds ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Generate 4 Fresh UK Ads
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  "ALL",
                  "FACEBOOK_AD",
                  "GOOGLE_AD",
                  "LOCAL_GROUP",
                  "WHATSAPP_TEMPLATE",
                ].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannelFilter(ch)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      channelFilter === ch
                        ? "bg-amber-500 text-slate-950"
                        : "border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-white"
                    }`}
                  >
                    {ch === "ALL" ? "All Channels" : CHANNEL_LABELS[ch]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {filteredCampaigns.map((c) => (
                <article
                  key={c.id}
                  className="glass-panel flex flex-col justify-between gap-4 rounded-2xl p-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-amber-300">
                        {CHANNEL_LABELS[c.channel] || c.channel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(c.id)}
                        className="rounded-lg p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <h3 className="text-base font-extrabold text-white">
                      {c.headline}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-line">
                      {c.bodyCopy}
                    </p>
                    {c.targetAudience && (
                      <p className="rounded-lg border border-white/[0.06] bg-[#06090F]/70 p-2.5 text-[11px] text-slate-400">
                        <strong className="text-slate-300">Target:</strong>{" "}
                        {c.targetAudience}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 border-t border-white/[0.06] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `ad-${c.id}`,
                          `${c.headline}\n\n${c.bodyCopy}`,
                          "ad creative"
                        )
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 py-2 text-xs font-bold text-white transition hover:bg-white/[0.1]"
                    >
                      {copiedId === `ad-${c.id}` ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-amber-400" />
                          Copy Ad Copy
                        </>
                      )}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: 15-Second Vertical Video Ad Studio */}
        {activeTab === "video" && <VideoAdStudio onNotify={showToast} />}

        {/* TAB 5: Self-Healing System Monitor */}
        {activeTab === "monitor" && (
          <div className="space-y-4">
            {logs.length === 0 ? (
              <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
                No system logs recorded yet. Click{" "}
                <strong>Run Growth Agent Now</strong> to record a heartbeat.
              </div>
            ) : (
              logs.map((log) => (
                <article
                  key={log.id}
                  className={`glass-panel rounded-2xl p-5 space-y-3 ${
                    log.severity === "ERROR" && !log.resolved
                      ? "border-rose-500/40"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {log.severity === "ERROR" ? (
                        <AlertTriangle className="h-4 w-4 text-rose-400" />
                      ) : log.severity === "WARN" ? (
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                      ) : (
                        <Info className="h-4 w-4 text-emerald-400" />
                      )}
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                          log.severity === "ERROR"
                            ? "bg-rose-500/20 text-rose-300"
                            : log.severity === "WARN"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {log.severity}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-300">
                        {log.source}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatUKDate(log.createdAt)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleToggleLogResolved(log.id, !log.resolved)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                        log.resolved
                          ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {log.resolved ? "Resolved" : "Mark Resolved"}
                    </button>
                  </div>

                  <p className="font-mono text-xs text-slate-200">
                    {log.message}
                  </p>

                  {log.aiDiagnosis && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-3.5 space-y-1">
                      <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        <Sparkles className="h-3 w-3" />
                        Gemini Self-Healing Diagnosis
                      </p>
                      <p className="text-xs leading-relaxed text-amber-100/90">
                        {log.aiDiagnosis}
                      </p>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </div>

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06090F]/85 p-4 backdrop-blur-md"
        >
          <div className="glass-panel-elevated w-full max-w-lg rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Import UK Trade Leads (CSV)
              </h3>
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Paste one lead per line in format:{" "}
              <code className="text-amber-300">
                BusinessName, ContactName, Trade, Area, Phone, Email
              </code>
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={`Didsbury Heating Ltd, Dave, Plumber, Manchester, 07700 900111, dave@didsburyheat.co.uk\nSalford Sparkies, Marcus, Electrician, Salford, 07700 900222, info@salfordspark.co.uk`}
              className="w-full rounded-xl border border-white/[0.1] bg-[#06090F] p-3 font-mono text-xs text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isImportingCsv}
                onClick={handleImportCsv}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
              >
                {isImportingCsv && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Import Leads
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/40 bg-[#06090F]/95 px-4 py-3 text-sm font-medium text-amber-200 shadow-2xl backdrop-blur-xl">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
