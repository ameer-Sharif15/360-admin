"use client";
import { uiConfirm } from "../../components/ConfirmDialogHost";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Megaphone,
  MessageCircle,
  Paperclip,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";
import { API_BASE_URL, apiRequest } from "../../lib/api";

type TabId = "overview" | "broadcast" | "messages" | "activity" | "orders" | "settings";

type BotOverview = {
  botStatus: {
    configured: boolean;
    mode: string;
    botEnabled: boolean;
    maintenanceMessage: string;
    aiEnabled: boolean;
    graphVersion: string;
    phoneNumberIdMasked: string;
    webAppUrl: string;
  };
  metrics: {
    totalBotUsers: number;
    active24h: number;
    active7d: number;
    totalMessages: number;
    totalInbound: number;
    totalOutbound: number;
    totalFailed: number;
    messages24h: number;
    totalWaOrders: number;
    successfulWaOrders: number;
    paidWaOrders: number;
    totalWaRevenue: number;
    totalBroadcasts: number;
  };
  topCustomers: WaUser[];
  recentOrders: any[];
  recentBroadcasts: BroadcastCampaign[];
};

type WaUser = {
  phone: string;
  displayName: string;
  email?: string;
  userId?: string;
  isOnboarded?: boolean;
  step?: string;
  lastActivityAt?: string | null;
  totalMessages: number;
  inboundCount: number;
  outboundCount: number;
  lastMessagePreview?: string;
  lastMessageDirection?: string;
  totalOrders: number;
  successfulOrders: number;
  paidOrders: number;
  totalSpent: number;
  lastOrderAt?: string | null;
};

type WaLog = {
  _id: string;
  phone: string;
  profileName?: string;
  direction: "inbound" | "outbound";
  messageType: string;
  body: string;
  mediaUrl?: string;
  mediaFilename?: string;
  mediaMimeType?: string;
  status: string;
  source: string;
  errorDetail?: string;
  createdAt: string;
};

type BroadcastCampaign = {
  _id: string;
  title?: string;
  message: string;
  mediaUrl?: string;
  mediaFilename?: string;
  audience: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  localLogCount: number;
  sentByName?: string;
  failedRecipients?: Array<{ phone: string; reason: string }>;
  createdAt: string;
};

type UploadedAttachment = {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
};

const formatDateTime = (val?: string | null) => {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleString("en-NG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
};

const formatNaira = (amount?: number) =>
  `₦${Number(amount || 0).toLocaleString("en-NG")}`;

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const isImageAttachment = (mime?: string, filename?: string, url?: string) => {
  const m = String(mime || "").toLowerCase();
  const f = String(filename || url || "").toLowerCase();
  return m.startsWith("image/") || /\.(png|jpe?g|gif|webp)(\?|$)/i.test(f);
};

export default function WhatsAppBotHubPage() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [overview, setOverview] = useState<BotOverview | null>(null);
  const [users, setUsers] = useState<WaUser[]>([]);
  const [activityLogs, setActivityLogs] = useState<WaLog[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  // Messages tab
  const [userSearch, setUserSearch] = useState("");
  const [selectedPhone, setSelectedPhone] = useState<string>("");
  const [threadMessages, setThreadMessages] = useState<WaLog[]>([]);
  const [threadOrders, setThreadOrders] = useState<any[]>([]);
  const [threadStep, setThreadStep] = useState<string>("");
  const [loadingThread, setLoadingThread] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyAttachment, setReplyAttachment] = useState<UploadedAttachment | null>(null);
  const [uploadingReplyFile, setUploadingReplyFile] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const replyFileRef = useRef<HTMLInputElement>(null);

  // Broadcast tab
  const [bcTitle, setBcTitle] = useState("");
  const [bcMessage, setBcMessage] = useState("");
  const [bcAudience, setBcAudience] = useState<"all" | "selected">("all");
  const [bcSelectedPhones, setBcSelectedPhones] = useState<Set<string>>(new Set());
  const [bcSearch, setBcSearch] = useState("");
  const [bcAttachment, setBcAttachment] = useState<UploadedAttachment | null>(null);
  const [uploadingBcFile, setUploadingBcFile] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const bcFileRef = useRef<HTMLInputElement>(null);

  // Activity filters
  const [actDirection, setActDirection] = useState("all");
  const [actSource, setActSource] = useState("all");
  const [actSearch, setActSearch] = useState("");
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Settings tab
  const [settingEnabled, setSettingEnabled] = useState(true);
  const [settingMaintenanceMsg, setSettingMaintenanceMsg] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const loadCoreData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ovRes, usersRes, ordersRes] = await Promise.all([
        apiRequest<BotOverview>("/api/whatsapp/admin/overview"),
        apiRequest<{ documents: WaUser[] }>("/api/whatsapp/admin/users"),
        apiRequest<{ documents: any[] }>("/api/whatsapp/admin/orders"),
      ]);
      setOverview(ovRes);
      setUsers(usersRes.documents || []);
      setOrders(ordersRes.documents || []);
      setSettingEnabled(ovRes.botStatus?.botEnabled !== false);
      setSettingMaintenanceMsg(ovRes.botStatus?.maintenanceMessage || "");
      if (!selectedPhone && (usersRes.documents || []).length > 0) {
        setSelectedPhone(usersRes.documents[0].phone);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to load WhatsApp Bot Hub");
    } finally {
      setLoading(false);
    }
  }, [selectedPhone]);

  const loadActivity = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const params = new URLSearchParams();
      if (actDirection !== "all") params.set("direction", actDirection);
      if (actSource !== "all") params.set("source", actSource);
      if (actSearch.trim()) params.set("search", actSearch.trim());
      params.set("limit", "150");
      const res = await apiRequest<{ documents: WaLog[] }>(
        `/api/whatsapp/admin/activity?${params.toString()}`
      );
      setActivityLogs(res.documents || []);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to load activity log");
    } finally {
      setLoadingActivity(false);
    }
  }, [actDirection, actSource, actSearch]);

  const loadThread = useCallback(async (phone: string) => {
    if (!phone) return;
    setLoadingThread(true);
    try {
      const res = await apiRequest<{
        messages: WaLog[];
        orders: any[];
        session: any;
      }>(`/api/whatsapp/admin/messages/${encodeURIComponent(phone)}`);
      setThreadMessages(res.messages || []);
      setThreadOrders(res.orders || []);
      setThreadStep(res.session?.step || "IDLE");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to load conversation");
    } finally {
      setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, []);

  useEffect(() => {
    if (activeTab === "activity") loadActivity();
  }, [activeTab, loadActivity]);

  useEffect(() => {
    if (activeTab === "messages" && selectedPhone) loadThread(selectedPhone);
  }, [activeTab, selectedPhone, loadThread]);

  // Real-time Socket.io updates for incoming/outgoing bot activity
  useEffect(() => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
    if (!token) return;

    let socket: any = null;
    let unmounted = false;
    import("socket.io-client")
      .then(({ io }) => {
        if (unmounted) return;
        socket = io(API_BASE_URL, {
          auth: { token },
          extraHeaders: { Authorization: `Bearer ${token}` },
          transports: ["polling", "websocket"],
          reconnectionAttempts: 3,
        });
        socket.on("connect", () => {
          socket.emit("join_channel", "admin_channel");
        });
        socket.on("whatsapp_activity", (evt: any) => {
          if (activeTab === "activity") loadActivity();
          if (activeTab === "messages" && selectedPhone && evt?.phone?.endsWith(selectedPhone.slice(-9))) {
            loadThread(selectedPhone);
          }
          apiRequest<BotOverview>("/api/whatsapp/admin/overview")
            .then(setOverview)
            .catch(() => {});
        });
      })
      .catch(() => {});

    return () => {
      unmounted = true;
      if (socket) socket.disconnect();
    };
  }, [activeTab, selectedPhone, loadActivity, loadThread]);

  const uploadAnyFile = async (
    file: File,
    onStart: () => void,
    onDone: (att: UploadedAttachment) => void,
    onEnd: () => void
  ) => {
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg("File is too large. Maximum size is 25 MB.");
      return;
    }
    onStart();
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest<{ url: string }>("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!res?.url) throw new Error("Upload did not return a file URL");
      onDone({
        url: res.url,
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      });
      flashSuccess(`Attached "${file.name}" (${formatBytes(file.size)})`);
    } catch (err: any) {
      setErrorMsg(err?.message || "File upload failed");
    } finally {
      onEnd();
    }
  };

  const handleSendDirectReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPhone) return;
    if (!replyText.trim() && !replyAttachment) {
      setErrorMsg("Enter a message or attach a file before sending.");
      return;
    }
    setSendingReply(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ message: string }>("/api/whatsapp/admin/send", {
        method: "POST",
        body: JSON.stringify({
          phone: selectedPhone,
          message: replyText.trim(),
          mediaUrl: replyAttachment?.url || "",
          mediaFilename: replyAttachment?.filename || "",
          mediaMimeType: replyAttachment?.mimeType || "",
        }),
      });
      setReplyText("");
      setReplyAttachment(null);
      flashSuccess(res.message || "Message sent!");
      await loadThread(selectedPhone);
      await loadCoreData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to send message");
    } finally {
      setSendingReply(false);
    }
  };

  const handleResetSession = async (phone: string) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/whatsapp/admin/sessions/${encodeURIComponent(phone)}/reset`,
        { method: "POST" }
      );
      flashSuccess(res.message || "Session reset to MAIN_MENU");
      await loadThread(phone);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to reset session");
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcMessage.trim() && !bcAttachment) {
      setErrorMsg("Enter a broadcast message or attach a file.");
      return;
    }
    if (bcAudience === "selected" && bcSelectedPhones.size === 0) {
      setErrorMsg("Select at least one recipient user.");
      return;
    }
    const targetCount =
      bcAudience === "all" ? users.length : bcSelectedPhones.size;
    if (
      !await uiConfirm(
        `Send this WhatsApp broadcast to ${targetCount} recipient(s)?`
      )
    ) {
      return;
    }

    setSendingBroadcast(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ message: string }>("/api/whatsapp/admin/broadcast", {
        method: "POST",
        body: JSON.stringify({
          title: bcTitle.trim(),
          message: bcMessage.trim(),
          audience: bcAudience,
          phones: Array.from(bcSelectedPhones),
          mediaUrl: bcAttachment?.url || "",
          mediaFilename: bcAttachment?.filename || "",
          mediaMimeType: bcAttachment?.mimeType || "",
        }),
      });
      flashSuccess(res.message || "Broadcast completed!");
      setBcTitle("");
      setBcMessage("");
      setBcAttachment(null);
      setBcSelectedPhones(new Set());
      await loadCoreData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Broadcast failed");
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleSaveSettings = async (nextEnabled?: boolean) => {
    const enabledVal = typeof nextEnabled === "boolean" ? nextEnabled : settingEnabled;
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ message: string }>("/api/whatsapp/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          botEnabled: enabledVal,
          maintenanceMessage: settingMaintenanceMsg.trim(),
        }),
      });
      setSettingEnabled(enabledVal);
      flashSuccess(res.message || "Bot settings updated!");
      await loadCoreData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save bot settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const openUserChat = (phone: string) => {
    setSelectedPhone(phone);
    setActiveTab("messages");
  };

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const q = userSearch.toLowerCase();
    return users.filter((u) =>
      `${u.displayName} ${u.phone} ${u.email || ""} ${u.lastMessagePreview || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [users, userSearch]);

  const filteredBcUsers = useMemo(() => {
    if (!bcSearch.trim()) return users;
    const q = bcSearch.toLowerCase();
    return users.filter((u) =>
      `${u.displayName} ${u.phone}`.toLowerCase().includes(q)
    );
  }, [users, bcSearch]);

  const selectedUserObj = useMemo(
    () => users.find((u) => u.phone === selectedPhone) || null,
    [users, selectedPhone]
  );

  const botActive = overview?.botStatus?.botEnabled !== false;
  const metaConfigured = Boolean(overview?.botStatus?.configured);

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <style>{`
        .wa-messages-grid {
          display: grid;
          grid-template-columns: minmax(260px, 340px) 1fr;
          gap: 16px;
          min-height: 560px;
        }
        @media (max-width: 860px) {
          .wa-messages-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
      {/* Header Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #064E3B 0%, #0F172A 100%)",
          color: "#fff",
          borderRadius: 18,
          padding: "22px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          boxShadow: "0 12px 28px rgba(15, 23, 42, 0.16)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: "rgba(34, 197, 94, 0.2)",
              border: "1px solid rgba(74, 222, 128, 0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Bot size={28} color="#4ADE80" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
                WhatsApp Bot Command Center
              </h1>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: botActive ? "rgba(34,197,94,0.22)" : "rgba(239,68,68,0.28)",
                  color: botActive ? "#86EFAC" : "#FCA5A5",
                  border: `1px solid ${botActive ? "#22C55E" : "#EF4444"}`,
                }}
              >
                {botActive ? "BOT ACTIVE" : "BOT PAUSED"}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: metaConfigured ? "rgba(59,130,246,0.25)" : "rgba(245,158,11,0.25)",
                  color: metaConfigured ? "#BFDBFE" : "#FDE68A",
                }}
              >
                {metaConfigured ? "Meta Cloud API Connected" : "Local Log Mode"}
              </span>
            </div>
            <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#CBD5E1" }}>
              Broadcast messages with any file · Inspect all conversations · Track top ordering customers · Control bot live
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            onClick={() => handleSaveSettings(!botActive)}
            disabled={savingSettings}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 14px",
              borderRadius: 10,
              border: "none",
              background: botActive ? "#EF4444" : "#22C55E",
              color: "#fff",
              fontSize: 12.5,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {botActive ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
            {botActive ? "Pause Bot" : "Resume Bot"}
          </button>
          <button
            onClick={() => {
              loadCoreData();
              if (activeTab === "activity") loadActivity();
              if (activeTab === "messages" && selectedPhone) loadThread(selectedPhone);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 14px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div
          style={{
            background: "#FEE2E2",
            border: "1px solid #FECACA",
            color: "#991B1B",
            padding: "11px 14px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertCircle size={16} /> {errorMsg}
          </span>
          <button
            onClick={() => setErrorMsg(null)}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#991B1B" }}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {successMsg && (
        <div
          style={{
            background: "#D1FAE5",
            border: "1px solid #A7F3D0",
            color: "#065F46",
            padding: "11px 14px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <CheckCircle2 size={16} /> {successMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          background: "#fff",
          padding: 8,
          borderRadius: 14,
          border: "1px solid #E2E8F0",
        }}
      >
        {[
          { id: "overview" as TabId, label: "Overview & Top Buyers", icon: Trophy },
          { id: "broadcast" as TabId, label: "Broadcast & Files", icon: Megaphone },
          { id: "messages" as TabId, label: `Messages (${users.length})`, icon: MessageCircle },
          { id: "activity" as TabId, label: "Live Activity", icon: Activity },
          { id: "orders" as TabId, label: `Bot Orders (${orders.length})`, icon: ShoppingBag },
          { id: "settings" as TabId, label: "Bot Settings", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 14px",
                borderRadius: 10,
                border: "none",
                background: active ? "#0F172A" : "transparent",
                color: active ? "#fff" : "#475569",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {loading && !overview ? (
        <div style={{ textAlign: "center", padding: 60, color: "#64748B", fontWeight: 600 }}>
          Loading WhatsApp Bot Command Center...
        </div>
      ) : (
        <>
          {/* ─── TAB 1: OVERVIEW & TOP ORDERING CUSTOMERS ─── */}
          {activeTab === "overview" && overview && (
            <div style={{ display: "grid", gap: 20 }}>
              {/* KPI Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 14,
                }}
              >
                {[
                  {
                    label: "Total Bot Users",
                    val: overview.metrics.totalBotUsers,
                    sub: `${overview.metrics.active24h} active 24h · ${overview.metrics.active7d} in 7d`,
                    color: "#0EA5E9",
                  },
                  {
                    label: "Total Messages",
                    val: overview.metrics.totalMessages,
                    sub: `${overview.metrics.totalInbound} in · ${overview.metrics.totalOutbound} out`,
                    color: "#8B5CF6",
                  },
                  {
                    label: "Successful Orders",
                    val: overview.metrics.successfulWaOrders,
                    sub: `${overview.metrics.paidWaOrders} paid / ${overview.metrics.totalWaOrders} total`,
                    color: "#10B981",
                  },
                  {
                    label: "Bot Order Revenue",
                    val: formatNaira(overview.metrics.totalWaRevenue),
                    sub: "Paid / confirmed WhatsApp orders",
                    color: "#F59E0B",
                  },
                  {
                    label: "Broadcasts Sent",
                    val: overview.metrics.totalBroadcasts,
                    sub: `${overview.metrics.totalFailed} failed deliveries`,
                    color: "#EF4444",
                  },
                ].map((c) => (
                  <div
                    key={c.label}
                    style={{
                      background: "#fff",
                      borderRadius: 14,
                      padding: 18,
                      border: "1px solid #E2E8F0",
                      borderLeft: `4px solid ${c.color}`,
                      boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#64748B", textTransform: "uppercase" }}>
                      {c.label}
                    </div>
                    <div style={{ fontSize: 26, fontWeight: 900, color: "#0F172A", marginTop: 4 }}>
                      {c.val}
                    </div>
                    <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 4 }}>{c.sub}</div>
                  </div>
                ))}
              </div>

              {/* Most Successful Ordering Customers Leaderboard */}
              <div
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  padding: 20,
                  border: "1px solid #E2E8F0",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Trophy size={19} color="#F59E0B" />
                    <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                      Most Successful Ordering Customers (WhatsApp Bot)
                    </h2>
                  </div>
                  <span style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>
                    Top {overview.topCustomers.length} buyers
                  </span>
                </div>

                {overview.topCustomers.length === 0 ? (
                  <p style={{ color: "#64748B", fontSize: 13, margin: "20px 0" }}>
                    No WhatsApp bot orders yet. Once customers place orders through the bot, the leaderboard will appear here automatically.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
                      <thead>
                        <tr style={{ borderBottom: "2px solid #F1F5F9", textAlign: "left", fontSize: 11.5, color: "#64748B", textTransform: "uppercase" }}>
                          <th style={{ padding: "10px 8px" }}>Rank</th>
                          <th style={{ padding: "10px 8px" }}>Customer</th>
                          <th style={{ padding: "10px 8px" }}>Phone</th>
                          <th style={{ padding: "10px 8px" }}>Successful / Total</th>
                          <th style={{ padding: "10px 8px" }}>Paid</th>
                          <th style={{ padding: "10px 8px" }}>Total Spent</th>
                          <th style={{ padding: "10px 8px" }}>Last Activity</th>
                          <th style={{ padding: "10px 8px", textAlign: "right" }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.topCustomers.map((c, idx) => (
                          <tr key={c.phone} style={{ borderBottom: "1px solid #F8FAFC", fontSize: 13 }}>
                            <td style={{ padding: "11px 8px", fontWeight: 900, color: idx === 0 ? "#D97706" : idx === 1 ? "#64748B" : idx === 2 ? "#B45309" : "#94A3B8" }}>
                              #{idx + 1}
                            </td>
                            <td style={{ padding: "11px 8px", fontWeight: 800, color: "#0F172A" }}>
                              {c.displayName}
                            </td>
                            <td style={{ padding: "11px 8px", fontFamily: "monospace", fontSize: 12, color: "#475569" }}>
                              +{c.phone}
                            </td>
                            <td style={{ padding: "11px 8px", fontWeight: 700, color: "#059669" }}>
                              {c.successfulOrders} / {c.totalOrders}
                            </td>
                            <td style={{ padding: "11px 8px", fontWeight: 700, color: "#2563EB" }}>
                              {c.paidOrders}
                            </td>
                            <td style={{ padding: "11px 8px", fontWeight: 800, color: "#0F172A" }}>
                              {formatNaira(c.totalSpent)}
                            </td>
                            <td style={{ padding: "11px 8px", fontSize: 12, color: "#64748B" }}>
                              {formatDateTime(c.lastOrderAt || c.lastActivityAt)}
                            </td>
                            <td style={{ padding: "11px 8px", textAlign: "right" }}>
                              <button
                                onClick={() => openUserChat(c.phone)}
                                style={{
                                  padding: "5px 11px",
                                  borderRadius: 8,
                                  border: "none",
                                  background: "#DCFCE7",
                                  color: "#166534",
                                  fontWeight: 700,
                                  fontSize: 12,
                                  cursor: "pointer",
                                }}
                              >
                                Message
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Broadcasts Summary */}
              {overview.recentBroadcasts.length > 0 && (
                <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #E2E8F0" }}>
                  <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 800 }}>
                    Recent Broadcast Campaigns
                  </h2>
                  <div style={{ display: "grid", gap: 10 }}>
                    {overview.recentBroadcasts.slice(0, 5).map((b) => (
                      <div
                        key={b._id}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          background: "#F8FAFC",
                          border: "1px solid #E2E8F0",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 800, fontSize: 13, color: "#0F172A" }}>
                            {b.title || "General Broadcast"}{" "}
                            {b.mediaFilename && (
                              <span style={{ fontSize: 11, color: "#2563EB", fontWeight: 700 }}>
                                · 📎 {b.mediaFilename}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
                            {b.message?.slice(0, 120) || "Attachment only"}
                          </div>
                        </div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#334155", textAlign: "right" }}>
                          <span style={{ color: "#059669" }}>{b.sentCount} sent</span> ·{" "}
                          <span style={{ color: "#DC2626" }}>{b.failedCount} failed</span>
                          {b.localLogCount > 0 ? ` · ${b.localLogCount} local` : ""}
                          <div style={{ color: "#94A3B8", fontSize: 11 }}>{formatDateTime(b.createdAt)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─── TAB 2: BROADCAST MESSAGE + ANY FILE ─── */}
          {activeTab === "broadcast" && (
            <div style={{ display: "grid", gap: 20 }}>
              <form
                onSubmit={handleSendBroadcast}
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  padding: 22,
                  border: "1px solid #E2E8F0",
                  display: "grid",
                  gap: 16,
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                    <Megaphone size={19} color="#16A34A" /> Send General WhatsApp Broadcast
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                    Send a message with ANY attached file (image, video, audio, PDF, Word, Excel, ZIP, etc. up to 25 MB) to all WhatsApp bot users or selected recipients.
                  </p>
                </div>

                {/* Audience Toggle */}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setBcAudience("all")}
                    style={{
                      padding: "9px 14px",
                      borderRadius: 10,
                      border: bcAudience === "all" ? "2px solid #16A34A" : "1px solid #CBD5E1",
                      background: bcAudience === "all" ? "#DCFCE7" : "#fff",
                      color: bcAudience === "all" ? "#166534" : "#334155",
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Users size={15} /> All Bot Users ({users.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBcAudience("selected")}
                    style={{
                      padding: "9px 14px",
                      borderRadius: 10,
                      border: bcAudience === "selected" ? "2px solid #16A34A" : "1px solid #CBD5E1",
                      background: bcAudience === "selected" ? "#DCFCE7" : "#fff",
                      color: bcAudience === "selected" ? "#166534" : "#334155",
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    Select Specific Users ({bcSelectedPhones.size})
                  </button>
                </div>

                {bcAudience === "selected" && (
                  <div style={{ border: "1px solid #E2E8F0", borderRadius: 12, padding: 12, background: "#F8FAFC", display: "grid", gap: 10 }}>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <input
                        placeholder="Search recipients by name or phone..."
                        value={bcSearch}
                        onChange={(e) => setBcSearch(e.target.value)}
                        style={{ flex: 1, minWidth: 200, padding: "8px 12px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12.5 }}
                      />
                      <button
                        type="button"
                        onClick={() => setBcSelectedPhones(new Set(filteredBcUsers.map((u) => u.phone)))}
                        style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setBcSelectedPhones(new Set())}
                        style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        Clear
                      </button>
                    </div>
                    <div style={{ maxHeight: 200, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 6 }}>
                      {filteredBcUsers.map((u) => {
                        const checked = bcSelectedPhones.has(u.phone);
                        return (
                          <label
                            key={u.phone}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "7px 10px",
                              borderRadius: 8,
                              background: checked ? "#DCFCE7" : "#fff",
                              border: `1px solid ${checked ? "#86EFAC" : "#E2E8F0"}`,
                              cursor: "pointer",
                              fontSize: 12,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setBcSelectedPhones((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(u.phone)) next.delete(u.phone);
                                  else next.add(u.phone);
                                  return next;
                                })
                              }
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {u.displayName}
                              </div>
                              <div style={{ fontSize: 10.5, color: "#64748B", fontFamily: "monospace" }}>+{u.phone}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <input
                  placeholder="Campaign Title (optional, e.g. Christmas Promo 2026)"
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  style={{ padding: "11px 14px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 13.5 }}
                />

                <textarea
                  rows={5}
                  placeholder="Type your WhatsApp broadcast message here... (Supports *bold*, _italic_, and links)"
                  value={bcMessage}
                  onChange={(e) => setBcMessage(e.target.value)}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 10,
                    border: "1px solid #CBD5E1",
                    fontSize: 13.5,
                    resize: "vertical",
                    fontFamily: "inherit",
                  }}
                />

                {/* Attach ANY File Box */}
                <div
                  style={{
                    border: "1.5px dashed #94A3B8",
                    borderRadius: 12,
                    padding: 14,
                    background: "#F8FAFC",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <input
                    ref={bcFileRef}
                    type="file"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      uploadAnyFile(
                        f,
                        () => setUploadingBcFile(true),
                        (att) => setBcAttachment(att),
                        () => {
                          setUploadingBcFile(false);
                          if (bcFileRef.current) bcFileRef.current.value = "";
                        }
                      );
                    }}
                  />
                  {bcAttachment ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                      {isImageAttachment(bcAttachment.mimeType, bcAttachment.filename, bcAttachment.url) ? (
                        <img
                          src={bcAttachment.url}
                          alt={bcAttachment.filename}
                          style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 8, border: "1px solid #CBD5E1" }}
                        />
                      ) : (
                        <div style={{ width: 46, height: 46, borderRadius: 8, background: "#E2E8F0", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <FileText size={22} color="#334155" />
                        </div>
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 13, color: "#0F172A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {bcAttachment.filename}
                        </div>
                        <div style={{ fontSize: 11, color: "#64748B" }}>
                          {formatBytes(bcAttachment.size)} · {bcAttachment.mimeType}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBcAttachment(null)}
                        style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #FECACA", background: "#FEE2E2", color: "#DC2626", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12.5, color: "#475569", display: "flex", alignItems: "center", gap: 8 }}>
                      <Paperclip size={16} /> Attach any file: Flyer/Image, PDF, Video, Audio, Word, Excel, CSV, ZIP (max 25 MB)
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={uploadingBcFile}
                    onClick={() => bcFileRef.current?.click()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "9px 14px",
                      borderRadius: 10,
                      border: "1px solid #CBD5E1",
                      background: "#fff",
                      color: "#0F172A",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Upload size={14} /> {uploadingBcFile ? "Uploading..." : bcAttachment ? "Change File" : "Choose File"}
                  </button>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <span style={{ fontSize: 12, color: "#64748B" }}>
                    Sending to <strong>{bcAudience === "all" ? users.length : bcSelectedPhones.size}</strong> recipient(s).
                    Note: Meta only delivers free-form messages to users within the 24-hour window unless approved templates are used.
                  </span>
                  <button
                    type="submit"
                    disabled={sendingBroadcast || uploadingBcFile}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "12px 22px",
                      borderRadius: 12,
                      border: "none",
                      background: "linear-gradient(135deg, #16A34A 0%, #15803D 100%)",
                      color: "#fff",
                      fontWeight: 800,
                      fontSize: 13.5,
                      cursor: sendingBroadcast ? "wait" : "pointer",
                      opacity: sendingBroadcast ? 0.7 : 1,
                    }}
                  >
                    <Send size={16} />
                    {sendingBroadcast ? "Sending Broadcast..." : "Send Broadcast Now"}
                  </button>
                </div>
              </form>

              {/* Broadcast History */}
              <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #E2E8F0" }}>
                <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 800 }}>Broadcast Campaign History</h3>
                {!overview?.recentBroadcasts?.length ? (
                  <p style={{ color: "#64748B", fontSize: 13 }}>No broadcast campaigns sent yet.</p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
                      <thead>
                        <tr style={{ borderBottom: "2px solid #F1F5F9", textAlign: "left", fontSize: 11.5, color: "#64748B", textTransform: "uppercase" }}>
                          <th style={{ padding: "8px" }}>Campaign</th>
                          <th style={{ padding: "8px" }}>Attachment</th>
                          <th style={{ padding: "8px" }}>Audience</th>
                          <th style={{ padding: "8px" }}>Results</th>
                          <th style={{ padding: "8px" }}>Sent By</th>
                          <th style={{ padding: "8px" }}>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.recentBroadcasts.map((b) => (
                          <tr key={b._id} style={{ borderBottom: "1px solid #F8FAFC", fontSize: 12.5 }}>
                            <td style={{ padding: "10px 8px" }}>
                              <div style={{ fontWeight: 800, color: "#0F172A" }}>{b.title || "General Broadcast"}</div>
                              <div style={{ color: "#64748B", fontSize: 11.5 }}>{b.message?.slice(0, 80) || "—"}</div>
                            </td>
                            <td style={{ padding: "10px 8px" }}>
                              {b.mediaUrl ? (
                                <a href={b.mediaUrl} target="_blank" rel="noreferrer" style={{ color: "#2563EB", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <Paperclip size={12} /> {b.mediaFilename || "File"}
                                </a>
                              ) : "—"}
                            </td>
                            <td style={{ padding: "10px 8px", textTransform: "capitalize" }}>{b.audience} ({b.totalRecipients})</td>
                            <td style={{ padding: "10px 8px", fontWeight: 700 }}>
                              <span style={{ color: "#059669" }}>{b.sentCount}✓</span>{" "}
                              <span style={{ color: "#DC2626" }}>{b.failedCount}✕</span>
                              {b.localLogCount > 0 && <span style={{ color: "#D97706" }}> {b.localLogCount} local</span>}
                            </td>
                            <td style={{ padding: "10px 8px", color: "#475569" }}>{b.sentByName || "Admin"}</td>
                            <td style={{ padding: "10px 8px", color: "#64748B", whiteSpace: "nowrap" }}>{formatDateTime(b.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── TAB 3: MESSAGES & USERS (2-PANEL VIEW) ─── */}
          {activeTab === "messages" && (
            <div className="wa-messages-grid">
              {/* Left: Users List */}
              <div
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  border: "1px solid #E2E8F0",
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  maxHeight: 680,
                }}
              >
                <div style={{ padding: 12, borderBottom: "1px solid #E2E8F0" }}>
                  <div style={{ position: "relative" }}>
                    <Search size={14} color="#94A3B8" style={{ position: "absolute", left: 10, top: 10 }} />
                    <input
                      placeholder="Search WhatsApp user..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 10px 8px 32px",
                        borderRadius: 8,
                        border: "1px solid #CBD5E1",
                        fontSize: 12.5,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>
                <div style={{ flex: 1, overflowY: "auto" }}>
                  {filteredUsers.length === 0 ? (
                    <p style={{ padding: 20, textAlign: "center", color: "#94A3B8", fontSize: 12.5 }}>
                      No WhatsApp users found.
                    </p>
                  ) : (
                    filteredUsers.map((u) => {
                      const active = u.phone === selectedPhone;
                      return (
                        <button
                          key={u.phone}
                          onClick={() => setSelectedPhone(u.phone)}
                          style={{
                            width: "100%",
                            textAlign: "left",
                            border: "none",
                            borderBottom: "1px solid #F1F5F9",
                            padding: "12px 14px",
                            background: active ? "#ECFDF5" : "#fff",
                            cursor: "pointer",
                            display: "grid",
                            gap: 3,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                            <strong style={{ fontSize: 13, color: "#0F172A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {u.displayName}
                            </strong>
                            <span style={{ fontSize: 10.5, color: "#64748B", whiteSpace: "nowrap" }}>
                              {formatDateTime(u.lastActivityAt)}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: "#64748B", fontFamily: "monospace" }}>+{u.phone}</div>
                          <div style={{ fontSize: 11.5, color: "#475569", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {u.lastMessagePreview || `${u.totalMessages} message(s)`}
                          </div>
                          <div style={{ display: "flex", gap: 8, marginTop: 2, fontSize: 10.5, fontWeight: 700 }}>
                            <span style={{ color: "#6366F1" }}>{u.totalMessages} msgs</span>
                            {u.totalOrders > 0 && (
                              <span style={{ color: "#059669" }}>
                                {u.successfulOrders}/{u.totalOrders} orders ({formatNaira(u.totalSpent)})
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right: Conversation Thread */}
              <div
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  border: "1px solid #E2E8F0",
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  maxHeight: 680,
                }}
              >
                {!selectedPhone ? (
                  <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "#94A3B8", fontWeight: 600 }}>
                    Select a user to inspect messages and reply
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        padding: "14px 18px",
                        borderBottom: "1px solid #E2E8F0",
                        background: "#F8FAFC",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 15, color: "#0F172A" }}>
                          {selectedUserObj?.displayName || `Guest +${selectedPhone}`}
                        </div>
                        <div style={{ fontSize: 11.5, color: "#64748B", fontFamily: "monospace" }}>
                          +{selectedPhone} · Step: <strong>{threadStep}</strong> · Orders:{" "}
                          <strong>{threadOrders.length}</strong>
                        </div>
                      </div>
                      <button
                        onClick={() => handleResetSession(selectedPhone)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "7px 11px",
                          borderRadius: 8,
                          border: "1px solid #CBD5E1",
                          background: "#fff",
                          color: "#334155",
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <RotateCcw size={13} /> Reset to Menu
                      </button>
                    </div>

                    <div
                      style={{
                        flex: 1,
                        overflowY: "auto",
                        padding: 16,
                        background: "#EFEAE2",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      {loadingThread ? (
                        <p style={{ textAlign: "center", color: "#64748B", fontSize: 13 }}>Loading messages...</p>
                      ) : threadMessages.length === 0 ? (
                        <p style={{ textAlign: "center", color: "#475569", fontSize: 13, background: "rgba(255,255,255,0.8)", padding: 14, borderRadius: 12 }}>
                          No logged messages for this user yet. New messages received/sent after this update will appear here live.
                        </p>
                      ) : (
                        threadMessages.map((m) => {
                          const isOut = m.direction === "outbound";
                          return (
                            <div
                              key={m._id}
                              style={{
                                alignSelf: isOut ? "flex-end" : "flex-start",
                                maxWidth: "78%",
                                background: isOut ? "#DCF8C6" : "#fff",
                                borderRadius: 12,
                                padding: "9px 12px",
                                boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
                                fontSize: 13,
                                color: "#0F172A",
                              }}
                            >
                              {m.mediaUrl && (
                                <div style={{ marginBottom: 6 }}>
                                  {isImageAttachment(m.mediaMimeType, m.mediaFilename, m.mediaUrl) ? (
                                    <a href={m.mediaUrl} target="_blank" rel="noreferrer">
                                      <img
                                        src={m.mediaUrl}
                                        alt={m.mediaFilename || "media"}
                                        style={{ maxWidth: 240, maxHeight: 200, borderRadius: 8, display: "block" }}
                                      />
                                    </a>
                                  ) : (
                                    <a
                                      href={m.mediaUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#1D4ED8", fontWeight: 700, fontSize: 12 }}
                                    >
                                      <FileText size={14} /> {m.mediaFilename || "Open Attachment"} <ExternalLink size={11} />
                                    </a>
                                  )}
                                </div>
                              )}
                              <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.body}</div>
                              <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 4, fontSize: 10, color: "#64748B" }}>
                                <span>{m.source}</span>
                                <span>·</span>
                                <span style={{ color: m.status === "failed" ? "#DC2626" : "#64748B", fontWeight: m.status === "failed" ? 700 : 400 }}>
                                  {m.status}
                                </span>
                                <span>·</span>
                                <span>{formatDateTime(m.createdAt)}</span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Direct Reply Composer with ANY File Upload */}
                    <form
                      onSubmit={handleSendDirectReply}
                      style={{
                        padding: 12,
                        borderTop: "1px solid #E2E8F0",
                        background: "#F8FAFC",
                        display: "grid",
                        gap: 8,
                      }}
                    >
                      {replyAttachment && (
                        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 8, background: "#E0F2FE", fontSize: 12, fontWeight: 700, color: "#0369A1" }}>
                          <ImageIcon size={14} />
                          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {replyAttachment.filename} ({formatBytes(replyAttachment.size)})
                          </span>
                          <button type="button" onClick={() => setReplyAttachment(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#0369A1" }}>
                            <X size={14} />
                          </button>
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          ref={replyFileRef}
                          type="file"
                          style={{ display: "none" }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            uploadAnyFile(
                              f,
                              () => setUploadingReplyFile(true),
                              (att) => setReplyAttachment(att),
                              () => {
                                setUploadingReplyFile(false);
                                if (replyFileRef.current) replyFileRef.current.value = "";
                              }
                            );
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => replyFileRef.current?.click()}
                          disabled={uploadingReplyFile}
                          title="Attach any file"
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 10,
                            border: "1px solid #CBD5E1",
                            background: "#fff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <Paperclip size={16} color={uploadingReplyFile ? "#94A3B8" : "#334155"} />
                        </button>
                        <input
                          placeholder="Reply directly on WhatsApp..."
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          style={{
                            flex: 1,
                            padding: "10px 12px",
                            borderRadius: 10,
                            border: "1px solid #CBD5E1",
                            fontSize: 13,
                          }}
                        />
                        <button
                          type="submit"
                          disabled={sendingReply || uploadingReplyFile}
                          style={{
                            padding: "10px 16px",
                            borderRadius: 10,
                            border: "none",
                            background: "#16A34A",
                            color: "#fff",
                            fontWeight: 800,
                            fontSize: 13,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <Send size={14} /> Send
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ─── TAB 4: LIVE ACTIVITY FEED ─── */}
          {activeTab === "activity" && (
            <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #E2E8F0", display: "grid", gap: 14 }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <input
                  placeholder="Search phone, name, message, or filename..."
                  value={actSearch}
                  onChange={(e) => setActSearch(e.target.value)}
                  style={{ flex: 1, minWidth: 220, padding: "9px 12px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 13 }}
                />
                <select value={actDirection} onChange={(e) => setActDirection(e.target.value)} style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 12.5, fontWeight: 600 }}>
                  <option value="all">All Directions</option>
                  <option value="inbound">Inbound (User → Bot)</option>
                  <option value="outbound">Outbound (Bot/Admin → User)</option>
                </select>
                <select value={actSource} onChange={(e) => setActSource(e.target.value)} style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 12.5, fontWeight: 600 }}>
                  <option value="all">All Sources</option>
                  <option value="webhook">Webhook (Inbound)</option>
                  <option value="bot_reply">Bot Reply</option>
                  <option value="broadcast">Broadcast</option>
                  <option value="admin_reply">Admin Direct Reply</option>
                  <option value="notification">Order Notification</option>
                </select>
                <button onClick={loadActivity} style={{ padding: "9px 14px", borderRadius: 10, border: "none", background: "#0F172A", color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                  Apply
                </button>
              </div>

              {loadingActivity ? (
                <p style={{ color: "#64748B", fontSize: 13 }}>Loading activity...</p>
              ) : activityLogs.length === 0 ? (
                <p style={{ color: "#64748B", fontSize: 13 }}>No activity logs match this filter yet.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
                    <thead>
                      <tr style={{ borderBottom: "2px solid #F1F5F9", textAlign: "left", fontSize: 11, color: "#64748B", textTransform: "uppercase" }}>
                        <th style={{ padding: 8 }}>Dir</th>
                        <th style={{ padding: 8 }}>User</th>
                        <th style={{ padding: 8 }}>Message</th>
                        <th style={{ padding: 8 }}>Source</th>
                        <th style={{ padding: 8 }}>Status</th>
                        <th style={{ padding: 8 }}>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityLogs.map((l) => (
                        <tr key={l._id} style={{ borderBottom: "1px solid #F8FAFC", fontSize: 12.5 }}>
                          <td style={{ padding: "9px 8px" }}>
                            {l.direction === "inbound" ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "#2563EB", fontWeight: 700 }}>
                                <ArrowDownLeft size={13} /> IN
                              </span>
                            ) : (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "#059669", fontWeight: 700 }}>
                                <ArrowUpRight size={13} /> OUT
                              </span>
                            )}
                          </td>
                          <td style={{ padding: "9px 8px" }}>
                            <button
                              onClick={() => openUserChat(l.phone)}
                              style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}
                            >
                              <div style={{ fontWeight: 700, color: "#0F172A" }}>{l.profileName || `+${l.phone}`}</div>
                              <div style={{ fontSize: 11, fontFamily: "monospace", color: "#64748B" }}>+{l.phone}</div>
                            </button>
                          </td>
                          <td style={{ padding: "9px 8px", maxWidth: 320 }}>
                            <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.body}</div>
                            {l.mediaUrl && (
                              <a href={l.mediaUrl} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: "#2563EB", fontWeight: 700 }}>
                                📎 {l.mediaFilename || "Attachment"}
                              </a>
                            )}
                          </td>
                          <td style={{ padding: "9px 8px", fontSize: 11.5, color: "#475569" }}>{l.source}</td>
                          <td style={{ padding: "9px 8px" }}>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 800,
                                padding: "2px 8px",
                                borderRadius: 999,
                                background: l.status === "failed" ? "#FEE2E2" : l.status === "local_log" ? "#FEF3C7" : "#DCFCE7",
                                color: l.status === "failed" ? "#DC2626" : l.status === "local_log" ? "#B45309" : "#166534",
                              }}
                            >
                              {l.status}
                            </span>
                          </td>
                          <td style={{ padding: "9px 8px", fontSize: 11.5, color: "#64748B", whiteSpace: "nowrap" }}>
                            {formatDateTime(l.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─── TAB 5: WHATSAPP BOT ORDERS ─── */}
          {activeTab === "orders" && (
            <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #E2E8F0" }}>
              <h2 style={{ margin: "0 0 14px", fontSize: 16, fontWeight: 800 }}>
                Orders Placed via WhatsApp Bot ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p style={{ color: "#64748B", fontSize: 13 }}>No WhatsApp bot orders recorded yet.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 740 }}>
                    <thead>
                      <tr style={{ borderBottom: "2px solid #F1F5F9", textAlign: "left", fontSize: 11, color: "#64748B", textTransform: "uppercase" }}>
                        <th style={{ padding: 8 }}>Order #</th>
                        <th style={{ padding: 8 }}>Customer</th>
                        <th style={{ padding: 8 }}>Type</th>
                        <th style={{ padding: 8 }}>Amount</th>
                        <th style={{ padding: 8 }}>Payment</th>
                        <th style={{ padding: 8 }}>Status</th>
                        <th style={{ padding: 8 }}>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => {
                        const orderNo = String(o._id || "").slice(-8).toUpperCase();
                        const phone = String(o.orderDetails?.customerPhone || o.user?.phone || "").replace(/\D/g, "");
                        return (
                          <tr key={o._id} style={{ borderBottom: "1px solid #F8FAFC", fontSize: 12.5 }}>
                            <td style={{ padding: "10px 8px", fontFamily: "monospace", fontWeight: 800 }}>{orderNo}</td>
                            <td style={{ padding: "10px 8px" }}>
                              <div style={{ fontWeight: 700 }}>{o.orderDetails?.customerName || o.user?.displayName || "Guest"}</div>
                              {phone && (
                                <button
                                  onClick={() => openUserChat(phone)}
                                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 11, fontFamily: "monospace", color: "#2563EB" }}
                                >
                                  +{phone}
                                </button>
                              )}
                            </td>
                            <td style={{ padding: "10px 8px" }}>{o.orderType || "General"}</td>
                            <td style={{ padding: "10px 8px", fontWeight: 800 }}>{formatNaira(o.totalAmount)}</td>
                            <td style={{ padding: "10px 8px" }}>
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  padding: "2px 8px",
                                  borderRadius: 999,
                                  textTransform: "uppercase",
                                  background: o.paymentStatus === "paid" ? "#DCFCE7" : "#FEF3C7",
                                  color: o.paymentStatus === "paid" ? "#166534" : "#B45309",
                                }}
                              >
                                {o.paymentStatus || "unpaid"}
                              </span>
                            </td>
                            <td style={{ padding: "10px 8px", textTransform: "capitalize", fontWeight: 700 }}>{o.status}</td>
                            <td style={{ padding: "10px 8px", color: "#64748B", whiteSpace: "nowrap" }}>{formatDateTime(o.createdAt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─── TAB 6: BOT SETTINGS ─── */}
          {activeTab === "settings" && overview && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 }}>
              <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #E2E8F0", display: "grid", gap: 14 }}>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Bot Control &amp; Maintenance Mode</h2>
                <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={settingEnabled}
                    onChange={(e) => setSettingEnabled(e.target.checked)}
                    style={{ width: 18, height: 18 }}
                  />
                  Automated Bot Replies Enabled
                </label>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                    Away / Maintenance Reply (sent when bot is paused)
                  </label>
                  <textarea
                    rows={4}
                    value={settingMaintenanceMsg}
                    onChange={(e) => setSettingMaintenanceMsg(e.target.value)}
                    style={{ width: "100%", padding: 12, borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 13, boxSizing: "border-box" }}
                  />
                </div>
                <button
                  onClick={() => handleSaveSettings()}
                  disabled={savingSettings}
                  style={{ padding: "11px 18px", borderRadius: 10, border: "none", background: "#0F172A", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer", width: "fit-content" }}
                >
                  {savingSettings ? "Saving..." : "Save Bot Settings"}
                </button>
              </div>

              <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: "1px solid #E2E8F0", display: "grid", gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Connection Diagnostics</h2>
                {[
                  ["WhatsApp Mode", overview.botStatus.mode],
                  ["Meta Credentials", overview.botStatus.configured ? "Configured" : "Missing (Local Log Mode)"],
                  ["Phone Number ID", overview.botStatus.phoneNumberIdMasked],
                  ["Graph API Version", overview.botStatus.graphVersion],
                  ["Gemini AI Assistant", overview.botStatus.aiEnabled ? "Enabled" : "Disabled"],
                  ["Web Tracking URL", overview.botStatus.webAppUrl],
                  ["Webhook Endpoints", "/webhook & /api/whatsapp/webhook"],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      fontSize: 12.5,
                      padding: "8px 0",
                      borderBottom: "1px solid #F1F5F9",
                    }}
                  >
                    <span style={{ color: "#64748B", fontWeight: 600 }}>{k}</span>
                    <strong style={{ color: "#0F172A", textAlign: "right", wordBreak: "break-all" }}>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
