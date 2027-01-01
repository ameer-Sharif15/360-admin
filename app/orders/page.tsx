"use client";
import { uiConfirm } from "../../components/ConfirmDialogHost";

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { getClients, Query, type Models } from "../../lib/appwrite";
import { API_BASE_URL } from "../../lib/api";
import { io, Socket } from "socket.io-client";
import LoaderButton from "../../components/LoaderButton";
import {
  RefreshCw,
  Search,
  Package,
  User,
  Mail,
  Phone,
  Hash,
  MapPin,
  Building2,
  BedDouble,
  Check,
  X,
  Play,
  Trash2,
  FileText,
  ShoppingCart,
  MessageSquare,
  AlertCircle,
  Zap,
  Calendar,
  Clock,
  Eye,
  UtensilsCrossed,
  Store,
  Compass,
  CheckCircle2,
  XCircle,
  Send,
  Dumbbell,
  Wrench,
  Globe,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
type OrderItem = {
  name?: string;
  title?: string;
  itemName?: string;
  quantity?: number;
  qty?: number;
  price?: number;
  unitPrice?: number;
  category?: string;
  description?: string;
  notes?: string;
  instructions?: string;
  specialInstructions?: string;
  options?: any;
  [key: string]: any;
};

type Order = {
  $id: string;
  _id?: string;
  id?: string;
  chat?: any;
  chatId?: string;
  $createdAt?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  user?: any;
  branchId?: string;
  branchName?: string;
  branch?: any;
  orderType: string;
  items: any[];
  checkInDate?: string;
  checkOutDate?: string;
  numberOfDays?: number;
  totalAmount: number;
  status: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";
  createdAt?: string;
  notes?: string;
  roomNumber?: string;
  location?: string;
  chatSummary?: string;
  deliveryAddress?: string;
  orderDetails?: any;
  [key: string]: any;
};

type ChatMessage = {
  _id: string;
  content: string;
  sender?: { name?: string; role?: string; displayName?: string; username?: string; [key: string]: any };
  createdAt?: string;
  [key: string]: any;
};

const COLLECTION = "orders";

// ─── Status helpers ───────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { color: string; bg: string; label: string; icon: React.ReactNode }> = {
  pending:     { color: "#D97706", bg: "#FEF3C7", label: "Pending", icon: <Clock size={12} /> },
  confirmed:   { color: "#059669", bg: "#D1FAE5", label: "Confirmed", icon: <CheckCircle2 size={12} /> },
  in_progress: { color: "#2563EB", bg: "#DBEAFE", label: "In Progress", icon: <Play size={12} /> },
  completed:   { color: "#059669", bg: "#D1FAE5", label: "Completed", icon: <CheckCircle2 size={12} /> },
  cancelled:   { color: "#DC2626", bg: "#FEE2E2", label: "Cancelled", icon: <XCircle size={12} /> },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || { color: "#6B7280", bg: "#F3F4F6", label: status, icon: <AlertCircle size={12} /> };
  return (
    <span style={{
      background: cfg.bg, color: cfg.color,
      padding: "4px 10px", borderRadius: 999,
      fontSize: 12, fontWeight: 700, whiteSpace: "nowrap",
      display: "inline-flex", alignItems: "center", gap: 5,
    }}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function getServiceTypeBadge(orderType?: string) {
  const t = (orderType || "general").toLowerCase();
  if (t.includes("kitchen") || t.includes("food") || t.includes("restaurant") || t.includes("dining") || t.includes("dish") || t.includes("meal")) {
    return { label: "Kitchen / Food", icon: <UtensilsCrossed size={13} />, bg: "#FEF3C7", color: "#B45309" };
  }
  if (t.includes("room") || t.includes("stay") || t.includes("hotel") || t.includes("booking") || t.includes("lodge")) {
    return { label: "Room Booking", icon: <BedDouble size={13} />, bg: "#EFF6FF", color: "#1D4ED8" };
  }
  if (t.includes("mart") || t.includes("minimart") || t.includes("store") || t.includes("shop") || t.includes("grocer")) {
    return { label: "Minimart Store", icon: <Store size={13} />, bg: "#ECFDF5", color: "#047857" };
  }
  if (t.includes("activity") || t.includes("tour") || t.includes("sport") || t.includes("event") || t.includes("experience")) {
    return { label: "Activity / Tour", icon: <Compass size={13} />, bg: "#FAF5FF", color: "#6B21A8" };
  }
  return { label: orderType || "General Order", icon: <Package size={13} />, bg: "#F3F4F6", color: "#374151" };
}

function getCustomerInfo(order: Order) {
  const u = typeof order.user === "object" && order.user !== null ? order.user : null;
  const od = order.orderDetails || {};

  const explicitCust = String(
    od.customerName || od.guestName || od.fullName || od.name || ""
  ).trim();
  const rawOrderUserName = String(order.userName || "").trim();
  const name =
    explicitCust ||
    (rawOrderUserName && !/^reception$/i.test(rawOrderUserName) ? rawOrderUserName : "") ||
    u?.displayName ||
    u?.name ||
    u?.username ||
    "Guest Customer";

  const email =
    od.customerEmail ||
    od.guestEmail ||
    od.email ||
    order.userEmail ||
    u?.email ||
    "No email provided";

  const phone =
    order.userPhone ||
    u?.phone ||
    od.customerPhone ||
    od.phone ||
    od.phoneNumber ||
    od.guestPhone ||
    "No phone provided";

  const userId =
    order.userId ||
    u?._id ||
    u?.id ||
    (typeof order.user === "string" ? order.user : null);

  return { name, email, phone, userId };
}

function getOrderServiceInfo(order: Order) {
  const od = order.orderDetails || {};
  const orderType = order.orderType || od.orderType || od.category || "General Order";
  const roomNumber = order.roomNumber || od.roomNumber || od.room || od.roomName;
  const location = order.location || od.location || od.table || od.tableNumber || od.diningArea || od.deliverySpot;
  const branchName = order.branchName || (typeof order.branch === "object" ? order.branch?.name : null) || od.branchName;
  const checkInDate = order.checkInDate || od.checkInDate || od.checkIn;
  const checkOutDate = order.checkOutDate || od.checkOutDate || od.checkOut;
  const numberOfDays = order.numberOfDays || od.numberOfDays || od.days || od.nights;
  const deliveryAddress = order.deliveryAddress || od.deliveryAddress || od.address;
  const notes = order.notes || od.notes || od.specialInstructions || od.instruction;

  const t = orderType.toLowerCase();
  const isKitchen = t.includes("kitchen") || t.includes("food") || t.includes("restaurant") || t.includes("dining") || t.includes("meal") || t.includes("dish");
  const isRoom = t.includes("room") || t.includes("stay") || t.includes("hotel") || t.includes("booking") || t.includes("lodge") || !!roomNumber;
  const isMart = t.includes("mart") || t.includes("minimart") || t.includes("store") || t.includes("shop");
  const isActivity = t.includes("activity") || t.includes("tour") || t.includes("sport") || t.includes("gym") || t.includes("event");

  return {
    orderType,
    roomNumber,
    location,
    branchName,
    checkInDate,
    checkOutDate,
    numberOfDays,
    deliveryAddress,
    notes,
    isKitchen,
    isRoom,
    isMart,
    isActivity,
  };
}

function normalizeOrderItem(it: any, index: number): OrderItem {
  if (typeof it === "string") {
    return { name: it, quantity: 1, price: 0 };
  }
  const name = it.name || it.title || it.itemName || it.label || it.foodName || `Item #${index + 1}`;
  const quantity = Number(it.quantity ?? it.qty ?? it.count ?? 1);
  const price = Number(it.price ?? it.unitPrice ?? it.amount ?? it.cost ?? 0);
  const category = it.category || it.type || it.section || undefined;
  const description = it.description || it.instructions || it.notes || it.specialInstructions || it.customization || undefined;

  return {
    ...it,
    name,
    quantity: isNaN(quantity) || quantity <= 0 ? 1 : quantity,
    price: isNaN(price) ? 0 : price,
    category,
    description,
  };
}

function parseOrderItems(order: Order): OrderItem[] {
  if (!order) return [];

  const candidates = [
    order.items,
    order.orderDetails?.items,
    order.orderDetails?.cart,
    order.orderDetails?.menuItems,
    order.orderDetails?.foodItems,
    (order as any).cart,
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((it, idx) => normalizeOrderItem(it, idx));
    }
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((it, idx) => normalizeOrderItem(it, idx));
        } else if (parsed && typeof parsed === "object") {
          return [normalizeOrderItem(parsed, 0)];
        }
      } catch {
        if (raw.trim().length > 0) {
          return [{ name: raw.trim(), quantity: 1, price: order.totalAmount || 0 }];
        }
      }
    }
    if (typeof raw === "object" && Object.keys(raw).length > 0) {
      return [normalizeOrderItem(raw, 0)];
    }
  }

  // Fallback for Room Booking if no explicit items array exists
  const svc = getOrderServiceInfo(order);
  if (svc.isRoom) {
    const roomTitle = svc.roomNumber ? `Room ${svc.roomNumber}` : (order.orderDetails?.roomName || "Room Reservation");
    const days = svc.numberOfDays || 1;
    return [{
      name: roomTitle,
      category: "Room Booking",
      quantity: days,
      price: days > 0 ? Math.round((order.totalAmount || 0) / days) : (order.totalAmount || 0),
      description: svc.checkInDate ? `Check-in: ${new Date(svc.checkInDate).toLocaleDateString()}` : undefined,
    }];
  }

  // Fallback for Service or Activity
  if (order.orderType && order.totalAmount) {
    return [{
      name: order.orderType,
      category: "Service / Booking",
      quantity: 1,
      price: order.totalAmount,
    }];
  }

  return [];
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function OrdersPage() {
  const [orders, setOrders]               = useState<Order[]>([]);
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState<string | null>(null);
  const [statusFilter, setStatusFilter]   = useState("all");
  const [typeFilter, setTypeFilter]       = useState("all");
  const [searchQuery, setSearchQuery]     = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [chatMessages, setChatMessages]   = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat]     = useState(false);
  const [updatingId, setUpdatingId]       = useState<string | null>(null);
  const [deletingId, setDeletingId]       = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [newOrderBadge, setNewOrderBadge] = useState(0);
  const [newOrderMsgText, setNewOrderMsgText] = useState("");
  const [sendingOrderMsg, setSendingOrderMsg] = useState(false);
  const [successMsg, setSuccessMsg]       = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const selectedOrderRef = useRef<Order | null>(null);

  useEffect(() => {
    selectedOrderRef.current = selectedOrder;
  }, [selectedOrder]);

  const clientBundle = useMemo(() => {
    try { return getClients(); }
    catch (e: any) { setError(e.message); return null; }
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // 1. Fetch from MongoDB backend API
      let backendOrders: any[] = [];
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
        const url = `${API_BASE_URL}/api/orders${statusFilter !== "all" ? `?status=${statusFilter}` : ""}`;
        const res = await fetch(url, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          backendOrders = Array.isArray(data) ? data : (data.documents || []);
        }
      } catch (err) {
        console.warn("Backend orders fetch notice:", err);
      }

      // 2. Fetch from Appwrite if available
      let appwriteOrders: any[] = [];
      if (clientBundle) {
        try {
          const queries: any[] = [Query.orderDesc("$createdAt")];
          if (statusFilter !== "all") queries.push(Query.equal("status", statusFilter));
          const res = await clientBundle.databases.listDocuments<Order & Models.Document>(
            clientBundle.databaseId, COLLECTION, queries
          );
          appwriteOrders = res.documents || [];
        } catch (_) {}
      }

      // Merge backend and Appwrite orders by unique ID
      const orderMap = new Map<string, any>();
      [...backendOrders, ...appwriteOrders].forEach((o: any) => {
        const key = o.$id || o._id || o.id;
        if (key && !orderMap.has(key)) {
          orderMap.set(key, { ...o, $id: key });
        }
      });

      const merged = Array.from(orderMap.values());
      // Sort newest first
      merged.sort((a: any, b: any) => {
        const tA = new Date(a.$createdAt || a.createdAt || 0).getTime();
        const tB = new Date(b.$createdAt || b.createdAt || 0).getTime();
        return tB - tA;
      });

      setOrders(merged);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, clientBundle]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // ─── Real-Time Socket Connection (No Refresh Needed) ────────────────────────
  useEffect(() => {
    let socket: Socket | null = null;
    try {
      socket = io(API_BASE_URL, {
        transports: ["websocket", "polling"],
        reconnectionAttempts: 15,
        reconnectionDelay: 2000,
      });
      socketRef.current = socket;

      socket.on("connect", () => {
        setLiveConnected(true);
        socket?.emit("join_channel", "admin_channel");
        socket?.emit("join_channel", "support_channel");
      });

      socket.on("disconnect", () => {
        setLiveConnected(false);
      });

      // 🛎️ Real-Time: New Order Created
      socket.on("new_order", (newOrder: any) => {
        if (!newOrder) return;
        const normalized = { ...newOrder, $id: newOrder.$id || newOrder._id || newOrder.id };
        setOrders((prev) => {
          const exists = prev.some((o) => (o.$id || o._id) === normalized.$id);
          if (exists) return prev;
          return [normalized, ...prev];
        });
        setNewOrderBadge((count) => count + 1);
        setSuccessMsg(`🛎️ New Order #${String(normalized.$id).slice(-6).toUpperCase()} received!`);
      });

      // 🔄 Real-Time: Order Status or Details Updated
      socket.on("order_updated", (updated: any) => {
        if (!updated) return;
        const normalized = { ...updated, $id: updated.$id || updated._id || updated.id };
        setOrders((prev) =>
          prev.map((o) => (o.$id === normalized.$id || o._id === normalized.$id ? { ...o, ...normalized } : o))
        );
        setSelectedOrder((curr) => {
          if (curr && (curr.$id === normalized.$id || curr._id === normalized.$id)) {
            return { ...curr, ...normalized };
          }
          return curr;
        });
      });

      // 💬 Real-Time: Order Chat Messages
      socket.on("order_chat_message", ({ orderId, message }: any) => {
        if (selectedOrderRef.current && (selectedOrderRef.current.$id === orderId || selectedOrderRef.current._id === orderId)) {
          setChatMessages((prev) => {
            const exists = prev.some((m) => m._id === message._id);
            if (exists) return prev;
            return [...prev, message];
          });
        }
      });

      socket.on("new_message", (message: any) => {
        if (selectedOrderRef.current) {
          const targetChatId = selectedOrderRef.current.chat?._id || selectedOrderRef.current.chat || selectedOrderRef.current.chatId;
          const msgChatId = (message.chat as any)?._id || message.chat;
          if (targetChatId && String(targetChatId) === String(msgChatId)) {
            setChatMessages((prev) => {
              const exists = prev.some((m) => m._id === message._id);
              if (exists) return prev;
              return [...prev, message];
            });
          }
        }
      });
    } catch (err) {
      console.warn("Socket initialization failed:", err);
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  // Fetch chat summary for selected order
  const fetchOrderChat = async (order: Order) => {
    const orderId = order.$id || order._id || order.id;
    if (!orderId) return;
    setLoadingChat(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
      const headers: any = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      let res = await fetch(`${API_BASE_URL}/api/orders/${orderId}/messages`, { headers });
      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/api/chats/order/${orderId}/messages`, { headers });
      }

      if (res.ok) {
        const data = await res.json();
        setChatMessages(Array.isArray(data) ? data : data.messages || []);
      } else {
        setChatMessages([]);
      }
    } catch {
      setChatMessages([]);
    } finally {
      setLoadingChat(false);
    }
  };

  const handleSendOrderMessage = async () => {
    if (!newOrderMsgText.trim() || !selectedOrder) return;
    const orderId = selectedOrder.$id || selectedOrder._id;
    setSendingOrderMsg(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
      const res = await fetch(`${API_BASE_URL}/api/orders/${orderId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ content: newOrderMsgText.trim() }),
      });
      if (res.ok) {
        const msg = await res.json();
        setChatMessages((prev) => [...prev, msg]);
        setNewOrderMsgText("");
      }
    } catch (e: any) {
      console.warn("Could not post order message:", e);
    } finally {
      setSendingOrderMsg(false);
    }
  };

  const openOrderDetail = async (order: Order) => {
    const orderId = order.$id || order._id || order.id;
    setSelectedOrder(order);
    setChatMessages([]);
    fetchOrderChat(order);

    // Join order chat room on socket
    const targetChatId = order.chat?._id || order.chat || order.chatId;
    if (socketRef.current && targetChatId) {
      socketRef.current.emit("join_chat", String(targetChatId));
    }

    // Fresh live fetch from backend or Appwrite
    setLoadingDetails(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
      const res = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const fresh = await res.json();
        if (fresh) setSelectedOrder({ ...order, ...fresh, $id: orderId });
      } else if (clientBundle) {
        const fresh = await clientBundle.databases.getDocument<Order & Models.Document>(
          clientBundle.databaseId, COLLECTION, orderId
        );
        if (fresh) setSelectedOrder(fresh);
      }
    } catch (err) {
      console.warn("Could not refetch single order details:", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleStatusUpdate = async (orderId: string, newStatus: Order["status"]) => {
    setUpdatingId(orderId);
    try {
      // 1. Update in Backend API (MongoDB)
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
      try {
        await fetch(`${API_BASE_URL}/api/orders/${orderId}/status`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status: newStatus }),
        });
      } catch (_) {}

      // 2. Also update in Appwrite if available
      if (clientBundle) {
        try {
          await clientBundle.databases.updateDocument(
            clientBundle.databaseId, COLLECTION, orderId, { status: newStatus }
          );
        } catch (_) {}
      }

      // Update state immediately without requiring manual refresh
      setOrders((prev) =>
        prev.map((o) => (o.$id === orderId || o._id === orderId ? { ...o, status: newStatus } : o))
      );
      if (selectedOrder?.$id === orderId || selectedOrder?._id === orderId) {
        setSelectedOrder((prev) => prev ? { ...prev, status: newStatus } : null);
      }
      setSuccessMsg(`Order status updated to "${newStatus}" in real-time.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (orderId: string) => {
    if (!await uiConfirm("Delete this order permanently from the database?")) return;
    setDeletingId(orderId);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_jwt") : null;
      try {
        await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
          method: "DELETE",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
      } catch (_) {}

      if (clientBundle) {
        try {
          await clientBundle.databases.deleteDocument(clientBundle.databaseId, COLLECTION, orderId);
        } catch (_) {}
      }

      setOrders((prev) => prev.filter((o) => o.$id !== orderId && o._id !== orderId));
      if (selectedOrder?.$id === orderId || selectedOrder?._id === orderId) {
        setSelectedOrder(null);
      }
      setSuccessMsg("Order deleted successfully.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  // Search + department + type filter (client-side)
  const [deptTab, setDeptTab] = useState<"all" | "reception" | "kitchen" | "sellers" | "gym" | "services">("all");
  const q = searchQuery.toLowerCase().trim();
  const orderTypes = [...new Set(orders.map((o) => o.orderType).filter(Boolean))];
  const classifyOrderDept = (o: any): "reception" | "kitchen" | "sellers" | "gym" | "services" => {
    const t = String(o.orderType || "").toLowerCase();
    const firstItemName = String(o.items?.[0]?.name || o.orderDetails?.serviceName || "").toLowerCase();
    const isGym =
      t.includes("gym") ||
      String(o.orderDetails?.type || "").toLowerCase() === "gym" ||
      Boolean(o.orderDetails?.membershipId) ||
      firstItemName.includes("gym");
    if (isGym) return "gym";

    const isSeller =
      t.includes("mart") ||
      t.includes("seller") ||
      Boolean(o.orderDetails?.recordedBySeller) ||
      Boolean(o.orderDetails?.sellerId) ||
      Boolean(o.sellerId);
    if (isSeller) return "sellers";
    if (t.includes("room")) return "reception";
    if (t.includes("kitchen") || t.includes("food") || t.includes("restaurant") || t.includes("dining") || t.includes("meal") || t.includes("dish")) {
      return "kitchen";
    }
    return "services";
  };

  const deptRevenue = (key: "all" | "reception" | "kitchen" | "sellers" | "gym" | "services") => {
    return orders
      .filter((o) => (key === "all" || classifyOrderDept(o) === key) && o.status !== "cancelled")
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  };

  const formatOrderDateTime = (o: Order) => {
    const raw = o.createdAt || o.$createdAt || o.checkInDate;
    if (!raw) return "—";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    return `${d.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" })} · ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
  };

  const getOrderSourceInfo = (o: any) => {
    const explicit = String(o.orderSource || o.orderDetails?.orderSource || "").toLowerCase();
    const accName = String(o.user?.displayName || o.user?.username || "").toLowerCase();
    const isReception =
      explicit === "reception" ||
      o.orderDetails?.createdBy === "reception" ||
      /reception/i.test(accName);
    return {
      isReception,
      label: isReception ? "By Reception" : "Online Order",
    };
  };

  const filteredOrders = orders.filter((o) => {
    const matchDept = deptTab === "all" || classifyOrderDept(o) === deptTab;
    const matchType = typeFilter === "all" || o.orderType === typeFilter;
    if (!matchDept || !matchType) return false;
    if (!q) return true;
    const cust = getCustomerInfo(o);
    const haystack = [
      o.$id, cust.name, cust.email, cust.phone, o.orderType,
      (o.orderDetails as any)?.sellerName,
      o.roomNumber, o.location, o.branchName, o.deliveryAddress,
      o.status, o.totalAmount?.toString(),
    ].join(" ").toLowerCase();
    return haystack.includes(q);
  });

  const groupedOrdersByDate = useMemo(() => {
    const map = new Map<string, Order[]>();
    filteredOrders.forEach((o) => {
      const raw = o.createdAt || o.$createdAt || o.checkInDate;
      const d = raw ? new Date(raw) : new Date();
      const key = Number.isNaN(d.getTime())
        ? "Other"
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(o);
    });
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const yest = new Date(now.getTime() - 86400000);
    const yestKey = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, "0")}-${String(yest.getDate()).padStart(2, "0")}`;
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, list]) => {
        const readable =
          key === "Other"
            ? "Other Dates"
            : new Date(`${key}T12:00:00`).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              });
        const title =
          key === todayKey
            ? `Today — ${readable}`
            : key === yestKey
              ? `Yesterday — ${readable}`
              : readable;
        return { key, title, list };
      });
  }, [filteredOrders]);

  const totalRevenue = orders.filter((o) => o.status === "completed").reduce((a, o) => a + (o.totalAmount || 0), 0);



  return (
    <>
      <style>{`
        @keyframes ordSpin { to { transform: rotate(360deg); } }
        @keyframes ordSlide { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        @keyframes livePulse { 0% { transform: scale(0.95); opacity: 0.8; } 50% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(0.95); opacity: 0.8; } }
        .ord-card { animation: ordSlide 0.25s ease; }
        .ord-detail-panel { animation: ordSlide 0.2s ease; }

        .orders-layout {
          display: grid;
          gap: 20px;
        }
        .orders-list-grid {
          display: grid;
          gap: 14px;
        }
        @media (min-width: 1024px) {
          .orders-layout {
            grid-template-columns: 1fr 440px;
            align-items: start;
          }
        }
        @media (max-width: 640px) {
          .ord-header-row { flex-direction: column !important; align-items: stretch !important; }
          .ord-filters { flex-direction: column !important; gap: 8px !important; }
          .ord-stat-row { grid-template-columns: 1fr 1fr !important; }
          .ord-detail-info-grid { grid-template-columns: 1fr !important; }
          .ord-item-row { flex-direction: column !important; align-items: flex-start !important; gap: 6px !important; }
          .ord-action-row { flex-wrap: wrap !important; }
        }
      `}</style>

      <div style={{ display: "grid", gap: 20, maxWidth: 1440, margin: "0 auto" }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="ord-header-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "#111827" }}>Orders Management</h2>
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: liveConnected ? "#DCFCE7" : "#FEE2E2",
                color: liveConnected ? "#166534" : "#991B1B",
                padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700,
              }}>
                <span style={{
                  width: 7, height: 7, borderRadius: "50%",
                  background: liveConnected ? "#22C55E" : "#EF4444",
                  animation: liveConnected ? "livePulse 2s infinite" : "none",
                }} />
                {liveConnected ? "LIVE · Auto-sync active" : "Connecting..."}
              </div>
              {newOrderBadge > 0 && (
                <button
                  onClick={() => { setNewOrderBadge(0); fetchOrders(); }}
                  style={{
                    background: "#FF7F50", color: "#fff", border: "none",
                    borderRadius: 999, padding: "3px 10px", fontSize: 11, fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  +{newOrderBadge} New
                </button>
              )}
            </div>
            <p style={{ margin: 0, color: "#6B7280", fontSize: 14 }}>
              {filteredOrders.length} of {orders.length} orders · ₦{totalRevenue.toLocaleString()} revenue (completed)
            </p>
          </div>
          <button
            onClick={fetchOrders}
            disabled={loading}
            style={{ ...btnStyle, background: "#F3F4F6", color: "#374151", display: "flex", alignItems: "center", gap: 8 }}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} style={{ animation: loading ? "ordSpin 1s linear infinite" : "none" }} />
            Refresh
          </button>
        </div>

        {/* Success Alert Banner */}
        {successMsg && (
          <div style={{
            background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#065F46",
            padding: "10px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700,
            display: "flex", justifyContent: "space-between", alignItems: "center",
          }}>
            <span>{successMsg}</span>
            <button onClick={() => setSuccessMsg(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#065F46" }}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* ── Stats Row ──────────────────────────────────────────────────── */}
        <div className="ord-stat-row" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12 }}>
          {(["all","pending","confirmed","in_progress","completed"] as const).map((s) => {
            const count = s === "all" ? orders.length : orders.filter((o) => o.status === s).length;
            const cfg = s === "all" ? { color: "#374151", bg: "#F9FAFB" } : STATUS_CONFIG[s];
            return (
              <div key={s} onClick={() => setStatusFilter(s)} style={{
                padding: "14px 12px", borderRadius: 12, cursor: "pointer",
                background: statusFilter === s ? (s === "all" ? "#111827" : cfg.bg) : "#fff",
                border: `2px solid ${statusFilter === s ? (s === "all" ? "#111827" : cfg.color) : "#E5E7EB"}`,
                transition: "all 0.2s",
                boxShadow: statusFilter === s ? "0 4px 12px rgba(0,0,0,0.1)" : "none",
              }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: statusFilter === s ? (s === "all" ? "#fff" : cfg.color) : "#111" }}>{count}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: statusFilter === s ? (s === "all" ? "rgba(255,255,255,0.85)" : cfg.color) : "#6B7280", textTransform: "capitalize", marginTop: 2 }}>
                  {s.replace("_", " ")}
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Alert ──────────────────────────────────────────────────────── */}
        {error && (
          <div style={{ color: "#991B1B", background: "#FEF2F2", border: "1px solid #FECACA", padding: "12px 16px", borderRadius: 10, fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
            <AlertCircle size={18} color="#DC2626" />
            {error}
          </div>
        )}

        {/* ── Separated Department Tabs (Rooms, Kitchen, Sellers, Gym, Cash Point) ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
          {(
            [
              { key: "all", label: "All Orders", icon: <Package size={16} />, accent: "#111827", soft: "#F1F5F9" },
              { key: "reception", label: "Rooms (Reception)", icon: <BedDouble size={16} />, accent: "#2563EB", soft: "#EFF6FF" },
              { key: "kitchen", label: "Kitchen (Food)", icon: <UtensilsCrossed size={16} />, accent: "#EA580C", soft: "#FFF7ED" },
              { key: "sellers", label: "Selling Points", icon: <Store size={16} />, accent: "#059669", soft: "#ECFDF5" },
              { key: "gym", label: "Gym", icon: <Dumbbell size={16} />, accent: "#7C3AED", soft: "#F5F3FF" },
              { key: "services", label: "Service (Cash Point)", icon: <Wrench size={16} />, accent: "#0891B2", soft: "#ECFEFF" },
            ] as const
          ).map((t) => {
            const active = deptTab === t.key;
            const count = t.key === "all" ? orders.length : orders.filter((o) => classifyOrderDept(o) === t.key).length;
            const rev = deptRevenue(t.key);
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setDeptTab(t.key)}
                style={{
                  padding: "12px 14px",
                  borderRadius: 14,
                  border: `2px solid ${active ? t.accent : "#E5E7EB"}`,
                  background: active ? t.accent : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#0F172A",
                  cursor: "pointer",
                  textAlign: "left",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  transition: "all 0.18s ease",
                  boxShadow: active ? "0 8px 20px rgba(15,23,42,0.14)" : "0 1px 3px rgba(0,0,0,0.03)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                  <span style={{
                    width: 30, height: 30, borderRadius: 9,
                    background: active ? "rgba(255,255,255,0.2)" : t.soft,
                    color: active ? "#FFFFFF" : t.accent,
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                  }}>
                    {t.icon}
                  </span>
                  <span style={{
                    fontSize: 11, fontWeight: 900, padding: "2px 8px", borderRadius: 999,
                    background: active ? "rgba(255,255,255,0.22)" : "#F1F5F9",
                    color: active ? "#FFFFFF" : "#334155",
                  }}>
                    {count}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 800 }}>{t.label}</div>
                <div style={{ fontSize: 11, fontWeight: 700, opacity: active ? 0.9 : 0.65 }}>
                  ₦{rev.toLocaleString()}
                </div>
              </button>
            );
          })}
        </div>

        {/* ── Search & Filter Bar ─────────────────────────────────────────── */}
        <div style={{ background: "#fff", padding: "16px 20px", borderRadius: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.06)", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ flex: 1, minWidth: 240, position: "relative" }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#9CA3AF", display: "flex", alignItems: "center" }}>
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="Search by Order ID, customer name, phone, email, room, type…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...inputStyle, paddingLeft: 38, width: "100%", boxSizing: "border-box" }}
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ ...inputStyle, minWidth: 140 }}>
            <option value="all">All Service Types</option>
            {orderTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          {(searchQuery || typeFilter !== "all" || statusFilter !== "all") && (
            <button onClick={() => { setSearchQuery(""); setTypeFilter("all"); setStatusFilter("all"); }}
              style={{ ...btnStyle, background: "#F3F4F6", color: "#374151", padding: "10px 14px", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <X size={14} /> Clear
            </button>
          )}
          <span style={{ fontSize: 13, color: "#888", whiteSpace: "nowrap" }}>{filteredOrders.length} result{filteredOrders.length !== 1 ? "s" : ""}</span>
        </div>

        {/* ── Main layout: list + detail panel ────────────────────────────── */}
        <div className="orders-layout">

          {/* Orders List */}
          <div>
            {loading && orders.length === 0 ? (
              <div style={{ textAlign: "center", padding: 60, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                <RefreshCw size={32} color="#ff7f50" style={{ animation: "ordSpin 1s linear infinite" }} />
                <div style={{ color: "#888", fontSize: 15 }}>Loading orders from database…</div>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div style={{ textAlign: "center", padding: 60, color: "#9CA3AF", background: "#fff", borderRadius: 16 }}>
                <Package size={48} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                <div style={{ fontWeight: 600 }}>No orders match your search criteria</div>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 20 }}>
                {groupedOrdersByDate.map((section) => (
                  <div key={section.key} style={{ display: "grid", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: 6,
                        padding: "5px 12px", borderRadius: 999, background: "#FFFFFF",
                        border: "1px solid #E2E8F0", fontSize: 12, fontWeight: 800, color: "#0F172A",
                      }}>
                        <Calendar size={13} color="#FF7F50" />
                        {section.title}
                        <span style={{ background: "#FFF7ED", color: "#EA580C", padding: "1px 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 900 }}>
                          {section.list.length}
                        </span>
                      </span>
                      <div style={{ flex: 1, height: 1, background: "#E2E8F0" }} />
                    </div>
                    <div className="orders-list-grid">
                      {section.list.map((order) => {
                  const isSelected = selectedOrder?.$id === order.$id;
                  const cust = getCustomerInfo(order);
                  const svc = getServiceTypeBadge(order.orderType);
                  const orderItems = parseOrderItems(order);
                  const src = getOrderSourceInfo(order);

                  return (
                    <div
                      key={order.$id}
                      className="ord-card"
                      onClick={() => openOrderDetail(order)}
                      style={{
                        background: "#fff",
                        borderRadius: 14,
                        border: `2px solid ${isSelected ? "#ff7f50" : "#F3F4F6"}`,
                        padding: "16px 18px",
                        cursor: "pointer",
                        boxShadow: isSelected ? "0 4px 20px rgba(255,127,80,0.18)" : "0 2px 8px rgba(0,0,0,0.04)",
                        transition: "all 0.2s",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10, gap: 10 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                            <span style={{ fontWeight: 800, fontSize: 14, color: "#111827" }}>#{order.$id.slice(-8).toUpperCase()}</span>
                            <StatusBadge status={order.status} />
                            <span style={{
                              fontSize: 11, background: svc.bg, color: svc.color,
                              padding: "2px 8px", borderRadius: 999, fontWeight: 700,
                              display: "inline-flex", alignItems: "center", gap: 4,
                            }}>
                              {svc.icon}
                              {svc.label}
                            </span>
                            <span style={{
                              fontSize: 10.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999,
                              background: src.isReception ? "#EEF2FF" : "#ECFDF5",
                              color: src.isReception ? "#4338CA" : "#047857",
                              display: "inline-flex", alignItems: "center", gap: 4,
                            }}>
                              {src.isReception ? <Building2 size={10} /> : <Globe size={10} />}
                              {src.label}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 800, color: "#1F2937", marginBottom: 3 }}>
                            <User size={14} color="#6B7280" />
                            <span>{cust.name}</span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", fontSize: 12, color: "#6B7280" }}>
                            {cust.phone && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <Phone size={12} color="#9CA3AF" /> {cust.phone}
                              </span>
                            )}
                            {cust.email && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <Mail size={12} color="#9CA3AF" /> {cust.email}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: 17, fontWeight: 900, color: "#1A365D" }}>₦{(order.totalAmount || 0).toLocaleString()}</div>
                          <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600, marginTop: 2 }}>
                            {formatOrderDateTime(order)}
                          </div>
                        </div>
                      </div>

                      {/* Location / Room banner */}
                      {(order.roomNumber || order.location || order.branchName || order.deliveryAddress) && (
                        <div style={{ fontSize: 12, color: "#4B5563", background: "#F9FAFB", padding: "6px 10px", borderRadius: 8, display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
                          {order.roomNumber && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                              <BedDouble size={13} color="#2563EB" /> Room {order.roomNumber}
                            </span>
                          )}
                          {order.location && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <MapPin size={13} color="#EF4444" /> {order.location}
                            </span>
                          )}
                          {order.branchName && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Building2 size={13} color="#6B7280" /> {order.branchName}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Brief Item Preview (e.g. Rice, Drinks etc) */}
                      {orderItems.length > 0 && (
                        <div style={{ fontSize: 12, color: "#4B5563", marginBottom: 10 }}>
                          <span style={{ fontWeight: 600, color: "#374151" }}>Ordered: </span>
                          {orderItems.slice(0, 3).map((it, idx) => (
                            <span key={idx} style={{ background: "#F3F4F6", padding: "2px 6px", borderRadius: 4, marginRight: 6, fontSize: 11 }}>
                              {it.name || it.title || "Item"} {it.quantity || it.qty ? `×${it.quantity || it.qty}` : ""}
                            </span>
                          ))}
                          {orderItems.length > 3 && (
                            <span style={{ color: "#9CA3AF", fontSize: 11 }}>+{orderItems.length - 3} more</span>
                          )}
                        </div>
                      )}

                      {/* Quick action row */}
                      <div className="ord-action-row" style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }} onClick={(e) => e.stopPropagation()}>
                        {order.status === "pending" && (
                          <>
                            <LoaderButton
                              size="sm"
                              variant="success"
                              loading={updatingId === order.$id}
                              onClick={() => handleStatusUpdate(order.$id, "confirmed")}
                            >
                              <Check size={13} /> Confirm
                            </LoaderButton>
                            <LoaderButton
                              size="sm"
                              variant="danger"
                              loading={updatingId === order.$id}
                              onClick={() => handleStatusUpdate(order.$id, "cancelled")}
                            >
                              <X size={13} /> Cancel
                            </LoaderButton>
                          </>
                        )}
                        {order.status === "confirmed" && (
                          <LoaderButton
                            size="sm"
                            variant="primary"
                            loading={updatingId === order.$id}
                            onClick={() => handleStatusUpdate(order.$id, "in_progress")}
                          >
                            <Play size={13} /> Start
                          </LoaderButton>
                        )}
                        {order.status === "in_progress" && (
                          <LoaderButton
                            size="sm"
                            variant="success"
                            loading={updatingId === order.$id}
                            onClick={() => handleStatusUpdate(order.$id, "completed")}
                          >
                            <Check size={13} /> Complete
                          </LoaderButton>
                        )}
                        <button
                          onClick={() => openOrderDetail(order)}
                          style={{
                            padding: "6px 12px", borderRadius: 8, border: "1px solid #E5E7EB",
                            background: "#fff", color: "#374151", fontSize: 12, fontWeight: 600,
                            display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer",
                          }}
                        >
                          <Eye size={13} /> Details
                        </button>
                        <LoaderButton
                          size="sm"
                          variant="danger"
                          loading={deletingId === order.$id}
                          onClick={() => handleDelete(order.$id)}
                        >
                          <Trash2 size={13} /> {deletingId === order.$id ? "Deleting..." : "Delete"}
                        </LoaderButton>
                      </div>
                    </div>
                      );
                    })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Detail Panel ──────────────────────────────────────────────── */}
          {selectedOrder && (
            <div className="ord-detail-panel" style={{
              background: "#fff", borderRadius: 16,
              boxShadow: "0 8px 32px rgba(0,0,0,0.08)",
              border: "1px solid #E5E7EB",
              overflow: "hidden",
              position: "sticky", top: 20,
            }}>
              {/* Detail header */}
              <div style={{ background: "linear-gradient(135deg,#1A365D,#2563EB)", padding: "18px 20px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", color: "#fff" }}>
                <div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.75)", fontWeight: 800, letterSpacing: 1, marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                    ORDER DETAILS & DATABASE RECORD
                    {loadingDetails && <RefreshCw size={11} style={{ animation: "ordSpin 1s linear infinite" }} />}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 900 }}>#{selectedOrder.$id.slice(-8).toUpperCase()}</div>
                  <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <StatusBadge status={selectedOrder.status} />
                    {(() => {
                      const svc = getServiceTypeBadge(selectedOrder.orderType);
                      return (
                        <span style={{
                          fontSize: 11, background: "rgba(255,255,255,0.2)", color: "#fff",
                          padding: "3px 8px", borderRadius: 999, fontWeight: 700,
                          display: "inline-flex", alignItems: "center", gap: 4,
                        }}>
                          {svc.icon}
                          {svc.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  style={{ background: "rgba(255,255,255,0.18)", border: "none", color: "#fff", borderRadius: 8, padding: "6px 10px", cursor: "pointer", display: "flex", alignItems: "center" }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: "18px 20px", display: "grid", gap: 16, maxHeight: "80vh", overflowY: "auto" }}>

                {/* Customer Info (Real database fields) */}
                {(() => {
                  const cust = getCustomerInfo(selectedOrder);
                  return (
                    <Section title="Customer Information" icon={<User size={14} color="#1A365D" />}>
                      <div className="ord-detail-info-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <InfoRow label="Full Name" value={cust.name} icon={<User size={12} color="#6B7280" />} />
                        <InfoRow label="Email Address" value={cust.email} icon={<Mail size={12} color="#6B7280" />} />
                        <InfoRow label="Phone Number" value={cust.phone} icon={<Phone size={12} color="#6B7280" />} />
                        <InfoRow label="Customer ID" value={cust.userId ? cust.userId.slice(0, 12) + "…" : "N/A"} icon={<Hash size={12} color="#6B7280" />} mono />
                      </div>
                    </Section>
                  );
                })()}

                {/* Service & Order Classification — built from live DB data */}
                {(() => {
                  const svc = getOrderServiceInfo(selectedOrder);
                  const svcBadge = getServiceTypeBadge(svc.orderType);
                  return (
                    <Section title="Service & Booking Details" icon={<Building2 size={14} color="#1A365D" />}>
                      {/* Service Type Banner */}
                      <div style={{
                        background: svcBadge.bg, borderRadius: 10, padding: "10px 14px",
                        display: "flex", alignItems: "center", gap: 10, marginBottom: 12,
                        border: `1.5px solid ${svcBadge.color}22`,
                      }}>
                        <span style={{ color: svcBadge.color }}>{svcBadge.icon}</span>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 14, color: svcBadge.color }}>{svc.orderType}</div>
                          <div style={{ fontSize: 11, color: "#6B7280", marginTop: 1 }}>Service Classification</div>
                        </div>
                        <div style={{ marginLeft: "auto", textAlign: "right" }}>
                          <div style={{ fontWeight: 900, fontSize: 18, color: "#1A365D" }}>₦{(selectedOrder.totalAmount || 0).toLocaleString()}</div>
                          <div style={{ fontSize: 11, color: "#6B7280" }}>Total Amount</div>
                        </div>
                      </div>

                      <div className="ord-detail-info-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        {svc.roomNumber && <InfoRow label="Room Number" value={svc.roomNumber} icon={<BedDouble size={12} color="#2563EB" />} />}
                        {svc.location && <InfoRow label="Location / Table" value={svc.location} icon={<MapPin size={12} color="#EF4444" />} />}
                        {svc.branchName && <InfoRow label="Branch" value={svc.branchName} icon={<Building2 size={12} color="#6B7280" />} />}
                        {svc.checkInDate && (
                          <InfoRow label="Check-In Date" value={new Date(svc.checkInDate).toLocaleDateString("en-NG", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })} icon={<Calendar size={12} color="#059669" />} />
                        )}
                        {svc.checkOutDate && (
                          <InfoRow label="Check-Out Date" value={new Date(svc.checkOutDate).toLocaleDateString("en-NG", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })} icon={<Calendar size={12} color="#DC2626" />} />
                        )}
                        {svc.numberOfDays !== undefined && svc.numberOfDays !== null && (
                          <InfoRow label="Duration" value={`${svc.numberOfDays} Day${Number(svc.numberOfDays) !== 1 ? "s" : ""}`} icon={<Clock size={12} color="#6B7280" />} />
                        )}
                        {svc.deliveryAddress && <InfoRow label="Delivery Address" value={svc.deliveryAddress} icon={<MapPin size={12} color="#7C3AED" />} />}
                        <InfoRow
                          label="Date Placed"
                          value={new Date(selectedOrder.createdAt || selectedOrder.$createdAt || "").toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                          icon={<Calendar size={12} color="#6B7280" />}
                        />
                      </div>

                      {svc.notes && (
                        <div style={{ marginTop: 10, padding: "10px 14px", background: "#FFFBEB", borderRadius: 8, fontSize: 13, color: "#92400E", display: "flex", gap: 8, alignItems: "flex-start" }}>
                          <FileText size={16} color="#D97706" style={{ flexShrink: 0, marginTop: 2 }} />
                          <div><strong>Special Instructions / Note:</strong> {svc.notes}</div>
                        </div>
                      )}
                    </Section>
                  );
                })()}

                {/* Full Ordered Items Breakdown — Kitchen / Minimart / Room / Activity */}
                {(() => {
                  const items = parseOrderItems(selectedOrder);
                  const svc = getOrderServiceInfo(selectedOrder);
                  const svcBadge = getServiceTypeBadge(svc.orderType);

                  if (items.length === 0) return null;

                  const sectionTitle = svc.isKitchen
                    ? "Kitchen / Food Order Items"
                    : svc.isMart
                    ? "Minimart Cart Items"
                    : svc.isRoom
                    ? "Room Booking Details"
                    : svc.isActivity
                    ? "Activity Booking Items"
                    : "Ordered Items Breakdown";

                  return (
                    <Section title={sectionTitle} icon={<ShoppingCart size={14} color="#1A365D" />}>
                      <div style={{ display: "grid", gap: 8 }}>
                        {items.map((item, i) => {
                          const itName = item.name || `Item #${i + 1}`;
                          const itQty = Number(item.quantity ?? 1);
                          const itPrice = Number(item.price ?? 0);
                          const itSubtotal = itQty * itPrice;
                          const itDesc = item.description;

                          return (
                            <div key={i} className="ord-item-row" style={{
                              display: "flex", justifyContent: "space-between", alignItems: "flex-start",
                              padding: "12px 14px", background: "#F9FAFB", borderRadius: 10,
                              border: `1px solid ${svcBadge.bg === "#F3F4F6" ? "#E5E7EB" : svcBadge.bg}`,
                              gap: 12,
                            }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                                  <div style={{ fontWeight: 700, fontSize: 14, color: "#111827" }}>{itName}</div>
                                  {item.category && (
                                    <span style={{
                                      fontSize: 11, background: svcBadge.bg, color: svcBadge.color,
                                      padding: "1px 8px", borderRadius: 999, fontWeight: 700,
                                    }}>
                                      {item.category}
                                    </span>
                                  )}
                                </div>
                                {itDesc && (
                                  <div style={{ fontSize: 12, color: "#6B7280", fontStyle: "italic", display: "flex", alignItems: "flex-start", gap: 4 }}>
                                    <FileText size={11} style={{ flexShrink: 0, marginTop: 2 }} />
                                    {itDesc}
                                  </div>
                                )}
                              </div>
                              <div style={{ textAlign: "right", flexShrink: 0 }}>
                                <div style={{ fontSize: 12, color: "#6B7280", marginBottom: 2 }}>
                                  {itQty} {itQty === 1 ? "unit" : "units"} × ₦{itPrice.toLocaleString()}
                                </div>
                                <div style={{ fontWeight: 900, fontSize: 15, color: "#1A365D" }}>
                                  ₦{itSubtotal.toLocaleString()}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Order Total */}
                      <div style={{
                        marginTop: 12, padding: "14px 16px",
                        background: "linear-gradient(135deg, #1A365D11, #2563EB11)",
                        borderRadius: 10, display: "flex", justifyContent: "space-between", alignItems: "center",
                        border: "1.5px solid #DBEAFE",
                      }}>
                        <div>
                          <div style={{ fontWeight: 700, color: "#1E40AF", fontSize: 13 }}>Order Total</div>
                          <div style={{ fontSize: 11, color: "#6B7280" }}>{items.length} item{items.length !== 1 ? "s" : ""} ordered</div>
                        </div>
                        <span style={{ fontWeight: 900, fontSize: 20, color: "#1A365D" }}>₦{(selectedOrder.totalAmount || 0).toLocaleString()}</span>
                      </div>
                    </Section>
                  );
                })()}

                {/* Status Update Controls */}
                <Section title="Update Order Status" icon={<Zap size={14} color="#1A365D" />}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    {selectedOrder.status === "pending" && (
                      <>
                        <LoaderButton
                          variant="success"
                          loading={updatingId === selectedOrder.$id}
                          onClick={() => handleStatusUpdate(selectedOrder.$id, "confirmed")}
                        >
                          <Check size={14} /> Confirm Order
                        </LoaderButton>
                        <LoaderButton
                          variant="danger"
                          loading={updatingId === selectedOrder.$id}
                          onClick={() => handleStatusUpdate(selectedOrder.$id, "cancelled")}
                        >
                          <X size={14} /> Cancel Order
                        </LoaderButton>
                      </>
                    )}
                    {selectedOrder.status === "confirmed" && (
                      <LoaderButton
                        variant="primary"
                        loading={updatingId === selectedOrder.$id}
                        onClick={() => handleStatusUpdate(selectedOrder.$id, "in_progress")}
                      >
                        <Play size={14} /> Mark In Progress
                      </LoaderButton>
                    )}
                    {selectedOrder.status === "in_progress" && (
                      <LoaderButton
                        variant="success"
                        loading={updatingId === selectedOrder.$id}
                        onClick={() => handleStatusUpdate(selectedOrder.$id, "completed")}
                      >
                        <Check size={14} /> Mark Completed
                      </LoaderButton>
                    )}
                    {["completed", "cancelled"].includes(selectedOrder.status) && (
                      <div style={{ fontSize: 13, color: "#6B7280", padding: "6px 0", fontStyle: "italic" }}>
                        Order is finalized as {selectedOrder.status}.
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed #E5E7EB", display: "flex", justifyContent: "flex-end" }}>
                    <LoaderButton
                      variant="danger"
                      loading={deletingId === selectedOrder.$id}
                      onClick={() => handleDelete(selectedOrder.$id)}
                    >
                      <Trash2 size={14} /> {deletingId === selectedOrder.$id ? "Deleting..." : "Delete Order"}
                    </LoaderButton>
                  </div>
                </Section>

                {/* Chat Summary & Live Messages */}
                <Section title="Order Review & Chat Messages" icon={<MessageSquare size={14} color="#1A365D" />}>
                  {loadingChat ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 14, color: "#888", fontSize: 13 }}>
                      <RefreshCw size={14} style={{ animation: "ordSpin 1s linear infinite" }} /> Fetching order conversation…
                    </div>
                  ) : chatMessages.length === 0 ? (
                    <div style={{ fontSize: 13, color: "#9CA3AF", fontStyle: "italic", padding: "10px 0" }}>
                      No chat messages logged for this order yet. Send a message below to initiate review.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: 8, maxHeight: 280, overflowY: "auto", paddingRight: 4 }}>
                      {chatMessages.map((msg, i) => {
                        const isStaff = msg.sender?.role === "staff" || msg.sender?.role === "admin" || msg.sender?.role === "super_admin";
                        return (
                          <div key={msg._id || i} style={{
                            padding: "9px 12px", borderRadius: 10,
                            background: isStaff ? "#EFF6FF" : "#F9FAFB",
                            borderLeft: `3px solid ${isStaff ? "#3B82F6" : "#E5E7EB"}`,
                          }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: isStaff ? "#2563EB" : "#374151" }}>
                                {msg.sender?.displayName || msg.sender?.name || msg.sender?.username || (isStaff ? "Admin / Staff" : "Customer")}
                                {msg.sender?.role ? ` (${msg.sender.role})` : ""}
                              </span>
                              {msg.createdAt && (
                                <span style={{ fontSize: 10, color: "#9CA3AF" }}>
                                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 13, color: "#1F2937", lineHeight: 1.4, whiteSpace: "pre-wrap" }}>
                              {msg.content}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Interactive Reply Input Bar */}
                  <div style={{ display: "flex", gap: 8, marginTop: 12, paddingTop: 12, borderTop: "1px solid #E5E7EB" }}>
                    <input
                      type="text"
                      value={newOrderMsgText}
                      onChange={(e) => setNewOrderMsgText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendOrderMessage();
                        }
                      }}
                      placeholder="Type a message to customer / support…"
                      style={{
                        flex: 1, padding: "8px 12px", borderRadius: 8,
                        border: "1px solid #D1D5DB", fontSize: 13, outline: "none",
                      }}
                    />
                    <LoaderButton
                      onClick={handleSendOrderMessage}
                      loading={sendingOrderMsg}
                      disabled={!newOrderMsgText.trim() || sendingOrderMsg}
                      style={{
                        padding: "8px 14px", borderRadius: 8,
                        background: newOrderMsgText.trim() ? "#1A365D" : "#9CA3AF",
                        color: "#fff", display: "inline-flex", alignItems: "center", gap: 6,
                        fontSize: 13, cursor: newOrderMsgText.trim() ? "pointer" : "not-allowed",
                      }}
                    >
                      <Send size={13} /> Send
                    </LoaderButton>
                  </div>
                </Section>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Helper Components ─────────────────────────────────────────────────────────
function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div style={{
        fontSize: 12, fontWeight: 800, color: "#4B5563", letterSpacing: 0.5,
        marginBottom: 10, textTransform: "uppercase", display: "flex", alignItems: "center", gap: 6,
      }}>
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function InfoRow({ label, value, mono, highlight, icon }: { label: string; value: string; mono?: boolean; highlight?: boolean; icon?: React.ReactNode }) {
  return (
    <div style={{ padding: "8px 10px", background: "#F9FAFB", borderRadius: 8, border: "1px solid #F3F4F6" }}>
      <div style={{
        fontSize: 10, fontWeight: 700, color: "#9CA3AF", letterSpacing: 0.5,
        textTransform: "uppercase", marginBottom: 2, display: "flex", alignItems: "center", gap: 4,
      }}>
        {icon}
        {label}
      </div>
      <div style={{
        fontSize: 13, fontWeight: highlight ? 800 : 600,
        color: highlight ? "#1A365D" : "#111827",
        fontFamily: mono ? "monospace" : undefined,
        wordBreak: "break-word",
      }}>
        {value}
      </div>
    </div>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  padding: "10px 14px", borderRadius: 10,
  border: "1.5px solid #E5E7EB", fontSize: 14,
  outline: "none", background: "#FAFAFA",
};

const btnStyle: React.CSSProperties = {
  padding: "10px 18px", borderRadius: 10, border: "none",
  background: "#ff7f50", color: "#fff", fontWeight: 700,
  cursor: "pointer", fontSize: 14,
};