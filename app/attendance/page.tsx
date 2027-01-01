"use client";
import { uiConfirm } from "../../components/ConfirmDialogHost";

import React, { useEffect, useMemo, useState } from "react";
import { getClients, Query, type Models } from "../../lib/appwrite";
import { API_BASE_URL, apiRequest } from "../../lib/api";
import { io } from "socket.io-client";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { drawLetterhead, stampDocumentFooter } from "../../lib/pdfLetterhead";
import AttendanceSettingsModal from "../../components/AttendanceSettingsModal";
import {
  FileDown,
  ScanLine,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Clock,
  LogOut as LogOutIcon,
  Edit3,
  Phone,
  ShieldCheck,
  MessageCircle,
  Trash2,
  UserPlus,
  Settings,
} from "lucide-react";

type WhatsAppScanner = {
  $id?: string;
  _id: string;
  name: string;
  phone: string;
  department?: string;
  staffId?: string;
  active: boolean;
  assignedBy?: { name?: string; email?: string };
  createdAt?: string;
};

type AttendanceActor = {
  userId?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
};

type Attendance = {
  $id: string;
  _id?: string;
  staffId: any;
  date: string;
  status: "present" | "absent" | "late" | "leave" | "off" | string;
  checkInTime?: string;
  checkOutTime?: string;
  checkInAt?: string;
  checkOutAt?: string;
  checkedInBy?: AttendanceActor;
  checkedOutBy?: AttendanceActor;
  scanMethod?: string;
  notes?: string;
  location?: string;
};

type StaffMember = {
  $id: string;
  _id?: string;
  name: string;
  employeeId?: string;
  department?: string;
  phone?: string;
  active?: boolean;
};

const ATTENDANCE_COLLECTION = "STAFF_ATTENDANCE";

const LAGOS_TZ = "Africa/Lagos";

const toHtmlTimeValue = (timeStr?: string, isoDate?: string): string => {
  if (isoDate) {
    const d = new Date(isoDate);
    if (!isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: LAGOS_TZ,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(d);
      return parts;
    }
  }
  if (!timeStr) return "";
  const m = timeStr.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!m) return "";
  let h = parseInt(m[1], 10);
  const min = m[2];
  const sec = m[3] || "00";
  const mer = (m[4] || "").toUpperCase();
  if (mer === "PM" && h < 12) h += 12;
  if (mer === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${min}:${sec}`;
};

export default function AttendancePage() {
  const [records, setRecords] = useState<Attendance[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: LAGOS_TZ }),
  );
  const [endDate, setEndDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: LAGOS_TZ }),
  );
  const [showMarkForm, setShowMarkForm] = useState(false);
  const [markForm, setMarkForm] = useState<{
    staffId: string;
    status: string;
    date: string;
    checkInTime: string;
    checkOutTime: string;
    notes: string;
  }>({
    staffId: "",
    status: "present",
    date: new Date().toLocaleDateString("en-CA", { timeZone: LAGOS_TZ }),
    checkInTime: "",
    checkOutTime: "",
    notes: "",
  });

  // Edit exact times modal
  const [editingRecord, setEditingRecord] = useState<Attendance | null>(null);
  const [editStatus, setEditStatus] = useState("present");
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Desk Scanner State
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [scanInput, setScanInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<{
    success: boolean;
    message: string;
    staffName?: string;
    action?: string;
  } | null>(null);

  // WhatsApp Attendance Scanners State
  const [waScanners, setWaScanners] = useState<WhatsAppScanner[]>([]);
  const [showWaModal, setShowWaModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [loadingScanners, setLoadingScanners] = useState(false);
  const [savingScanner, setSavingScanner] = useState(false);
  const [waSelectedStaffId, setWaSelectedStaffId] = useState("");
  const [waName, setWaName] = useState("");
  const [waPhone, setWaPhone] = useState("");
  const [waDept, setWaDept] = useState("Attendance Desk");

  const fetchWaScanners = async () => {
    setLoadingScanners(true);
    try {
      const res = await apiRequest("/api/attendance-scanners");
      setWaScanners(res?.documents || []);
    } catch (err: any) {
      console.error("Failed to load WhatsApp scanners:", err);
    } finally {
      setLoadingScanners(false);
    }
  };

  useEffect(() => {
    fetchWaScanners();
  }, []);

  const handleSelectStaffForWa = (staffId: string) => {
    setWaSelectedStaffId(staffId);
    const found = staff.find((s) => (s.$id || s._id) === staffId);
    if (found) {
      setWaName(found.name || "");
      setWaPhone(found.phone || "");
      setWaDept(found.department || "Attendance Desk");
    }
  };

  const handleAssignWaScanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waName.trim() || !waPhone.trim()) {
      setError("Please enter both staff name and WhatsApp phone number.");
      return;
    }
    setSavingScanner(true);
    try {
      await apiRequest("/api/attendance-scanners", {
        method: "POST",
        body: JSON.stringify({
          name: waName.trim(),
          phone: waPhone.trim(),
          department: waDept.trim() || "Attendance Desk",
          staffId: waSelectedStaffId || undefined,
        }),
      });
      setSuccessMsg(`${waName.trim()} assigned for 1-tap WhatsApp Attendance Scanning.`);
      setWaSelectedStaffId("");
      setWaName("");
      setWaPhone("");
      setWaDept("Attendance Desk");
      await fetchWaScanners();
    } catch (err: any) {
      setError(err?.message || "Failed to assign WhatsApp scanner.");
    } finally {
      setSavingScanner(false);
    }
  };

  const handleToggleWaScanner = async (scanner: WhatsAppScanner) => {
    try {
      await apiRequest(`/api/attendance-scanners/${scanner._id || scanner.$id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !scanner.active }),
      });
      setSuccessMsg(
        `${scanner.name} ${!scanner.active ? "activated" : "paused"} for WhatsApp scanning.`
      );
      await fetchWaScanners();
    } catch (err: any) {
      setError(err?.message || "Failed to update scanner status.");
    }
  };

  const handleRemoveWaScanner = async (scanner: WhatsAppScanner) => {
    if (!await uiConfirm(`Remove ${scanner.name} (${scanner.phone}) from WhatsApp Attendance Scanners?`)) {
      return;
    }
    try {
      await apiRequest(`/api/attendance-scanners/${scanner._id || scanner.$id}`, {
        method: "DELETE",
      });
      setSuccessMsg(`${scanner.name} removed from WhatsApp scanners.`);
      await fetchWaScanners();
    } catch (err: any) {
      setError(err?.message || "Failed to remove scanner.");
    }
  };

  const clientBundle = useMemo(() => {
    try {
      return getClients();
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(null), 4000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 6000);
      return () => clearTimeout(t);
    }
  }, [error]);

  const fetchData = async () => {
    if (!clientBundle) return;
    setLoading(true);
    try {
      const { databases, databaseId, COLLECTIONS } = clientBundle;

      const [attendanceRes, staffRes] = await Promise.all([
        databases.listDocuments<Attendance & Models.Document>(
          databaseId,
          COLLECTIONS[ATTENDANCE_COLLECTION],
          [
            Query.greaterThanEqual("date", startDate),
            Query.lessThanEqual("date", endDate),
            Query.orderDesc("date"),
            Query.orderDesc("$createdAt"),
          ],
        ),
        apiRequest("/api/staff?all=true"),
      ]);

      setRecords(attendanceRes.documents);
      const rawStaff = Array.isArray(staffRes)
        ? staffRes
        : Array.isArray(staffRes?.documents)
          ? staffRes.documents
          : [];
      setStaff(
        rawStaff.map((s: any) => ({
          ...s,
          $id: s._id || s.$id,
          _id: s._id || s.$id,
        })),
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [clientBundle, startDate, endDate]);

  // Real-time live attendance sync via Socket.IO
  useEffect(() => {
    let socket: any = null;
    try {
      socket = io(API_BASE_URL, { transports: ["websocket", "polling"] });
      socket.on("connect", () => {
        socket.emit("join_channel", "admin_channel");
      });
      socket.on("attendance_recorded", () => {
        fetchData();
      });
    } catch (_) {}

    return () => {
      if (socket) socket.disconnect();
    };
  }, [clientBundle, startDate, endDate]);

  // Exact WAT time formatter with seconds
  const formatExactTime = (timeStr?: string, isoDate?: string) => {
    if (isoDate) {
      const d = new Date(isoDate);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString("en-US", {
          timeZone: LAGOS_TZ,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        });
      }
    }
    if (!timeStr) return "—";
    if (timeStr.includes("T")) {
      const d = new Date(timeStr);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString("en-US", {
          timeZone: LAGOS_TZ,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        });
      }
    }
    return timeStr;
  };

  const computeDuration = (r: Attendance): string => {
    if (r.checkInAt && r.checkOutAt) {
      const diffMs = new Date(r.checkOutAt).getTime() - new Date(r.checkInAt).getTime();
      if (diffMs > 0) {
        const totalMins = Math.floor(diffMs / 60000);
        const hrs = Math.floor(totalMins / 60);
        const mins = totalMins % 60;
        const secs = Math.floor((diffMs % 60000) / 1000);
        return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m ${secs}s`;
      }
    }
    return "—";
  };

  const getStaffObj = (staffRef: any): StaffMember | null => {
    if (!staffRef) return null;
    if (typeof staffRef === "object") {
      const id = staffRef._id || staffRef.$id;
      const fromList = staff.find((s) => s.$id === id || s._id === id);
      return {
        $id: id || "",
        name: staffRef.name || fromList?.name || "Unknown Staff",
        employeeId: staffRef.employeeId || fromList?.employeeId,
        department: staffRef.department || fromList?.department,
        phone: staffRef.phone || fromList?.phone,
        active: staffRef.active ?? fromList?.active,
      };
    }
    return staff.find((s) => s.$id === staffRef || s._id === staffRef || s.employeeId === staffRef) || null;
  };

  const getStaffName = (staffObj: any) => getStaffObj(staffObj)?.name || "Unknown Staff";

  const getMethodLabel = (method?: string) => {
    switch (method) {
      case "whatsapp_bot":
        return { text: "WhatsApp Bot", bg: "#DCFCE7", color: "#15803D" };
      case "qr_scan":
        return { text: "QR Scan", bg: "#DBEAFE", color: "#1D4ED8" };
      case "desk_scanner":
        return { text: "Desk Scanner", bg: "#FFEDD5", color: "#C2410C" };
      case "leave_sync":
        return { text: "Approved Leave", bg: "#EDE9FE", color: "#6D28D9" };
      case "off_day":
        return { text: "Free Day / Off", bg: "#F3E8FF", color: "#7E22CE" };
      default:
        return { text: "Manual", bg: "#F1F5F9", color: "#475569" };
    }
  };

  const getStatusColor = (status: string) => {
    switch ((status || "").toLowerCase()) {
      case "present":
        return "#10B981";
      case "absent":
        return "#EF4444";
      case "late":
        return "#F59E0B";
      case "leave":
        return "#3B82F6";
      case "off":
        return "#8B5CF6";
      default:
        return "#6B7280";
    }
  };

  const generatePDF = async () => {
    setExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: "landscape" });
      const startY = await drawLetterhead(doc, {
        title: "Staff Attendance Exact Check-In & Check-Out Report",
        subtitle: `Reporting Period: ${startDate} to ${endDate} (WAT · Exact Timestamps) · 360 Degree Global Estate Ltd.`,
        docRef: `360-ATT-${startDate.replace(/-/g, "")}`,
        badge: "ATTENDANCE",
      });

      const presentCount = records.filter((r) => (r.status || "").toLowerCase() === "present").length;
      const absentCount = records.filter((r) => (r.status || "").toLowerCase() === "absent").length;
      const lateCount = records.filter((r) => (r.status || "").toLowerCase() === "late").length;
      const leaveCount = records.filter((r) => (r.status || "").toLowerCase() === "leave").length;

      const pageWidth = doc.internal.pageSize.getWidth();
      const cardY = startY;
      const cardHeight = 11;
      const cardSpacing = 4;
      const margin = 14;
      const availableWidth = pageWidth - margin * 2;
      const cardWidth = (availableWidth - cardSpacing * 4) / 5;

      const metrics = [
        { label: "TOTAL LOGS", val: `${records.length}`, color: [30, 41, 59] },
        { label: "PRESENT", val: `${presentCount}`, color: [16, 185, 129] },
        { label: "LATE", val: `${lateCount}`, color: [245, 158, 11] },
        { label: "ABSENT", val: `${absentCount}`, color: [239, 68, 68] },
        { label: "ON LEAVE", val: `${leaveCount}`, color: [99, 102, 241] },
      ];

      metrics.forEach((m, idx) => {
        const cx = margin + idx * (cardWidth + cardSpacing);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(cx, cardY, cardWidth, cardHeight, 1.5, 1.5, "F");
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.roundedRect(cx, cardY, cardWidth, cardHeight, 1.5, 1.5, "S");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(5.5);
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, cx + 3, cardY + 4);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(m.color[0], m.color[1], m.color[2]);
        doc.text(m.val, cx + 3, cardY + 9);
      });

      const tableColumn = [
        "#",
        "Staff Name & Phone",
        "Date",
        "Status",
        "Exact Check-In",
        "Exact Check-Out",
        "Duration",
        "Recorded By / Method",
        "Notes",
      ];
      const tableRows = records.map((record, idx) => {
        const sObj = getStaffObj(record.staffId);
        const actorName = record.checkedInBy?.name || record.checkedOutBy?.name || "Admin";
        const methodLbl = getMethodLabel(record.scanMethod).text;
        return [
          String(idx + 1),
          `${sObj?.name || "Unknown"}${sObj?.phone ? `\n${sObj.phone}` : ""}`,
          record.date,
          (record.status || "present").toUpperCase(),
          formatExactTime(record.checkInTime, record.checkInAt),
          formatExactTime(record.checkOutTime, record.checkOutAt),
          computeDuration(record),
          `${actorName}\n(${methodLbl})`,
          record.notes || record.location || "—",
        ];
      });

      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: cardY + cardHeight + 4,
        margin: { left: 14, right: 14 },
        styles: { fontSize: 7.5, cellPadding: 2.2, valign: "middle" },
        headStyles: { fillColor: [26, 54, 93], textColor: 255, fontStyle: "bold", fontSize: 7.5 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });

      stampDocumentFooter(doc, "Staff Attendance Exact Time Audit Log (WAT)");
      doc.save(`360_Attendance_Report_${startDate}_${endDate}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!markForm.staffId) return;
    setLoading(true);
    setError(null);
    try {
      await apiRequest("/api/staff/attendance", {
        method: "POST",
        body: JSON.stringify({
          staffId: markForm.staffId,
          status: markForm.status,
          date: markForm.date,
          checkInTime: markForm.checkInTime || undefined,
          checkOutTime: markForm.checkOutTime || undefined,
          notes: markForm.notes || undefined,
          scanMethod: "manual",
        }),
      });

      setShowMarkForm(false);
      setMarkForm({
        staffId: "",
        status: "present",
        date: new Date().toLocaleDateString("en-CA", { timeZone: LAGOS_TZ }),
        checkInTime: "",
        checkOutTime: "",
        notes: "",
      });
      setSuccessMsg("Exact attendance record saved!");
      await fetchData();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickCheckOut = async (record: Attendance) => {
    const id = record.$id || record._id;
    if (!id) return;
    setCheckingOutId(id);
    setError(null);
    try {
      await apiRequest(`/api/staff/attendance/${id}/checkout`, {
        method: "PUT",
        body: JSON.stringify({}),
      });
      setSuccessMsg(`Exact check-out recorded for ${getStaffName(record.staffId)}!`);
      await fetchData();
    } catch (e: any) {
      setError(e.message || "Failed to record check-out");
    } finally {
      setCheckingOutId(null);
    }
  };

  const openEditModal = (record: Attendance) => {
    setEditingRecord(record);
    setEditStatus((record.status || "present").toLowerCase());
    setEditCheckIn(toHtmlTimeValue(record.checkInTime, record.checkInAt));
    setEditCheckOut(toHtmlTimeValue(record.checkOutTime, record.checkOutAt));
    setEditNotes(record.notes || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const id = editingRecord.$id || editingRecord._id;
    setSavingEdit(true);
    setError(null);
    try {
      await apiRequest(`/api/staff/attendance/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: editStatus,
          checkInTime: editCheckIn || "",
          checkOutTime: editCheckOut || "",
          notes: editNotes,
        }),
      });
      setEditingRecord(null);
      setSuccessMsg("Attendance times updated!");
      await fetchData();
    } catch (e: any) {
      setError(e.message || "Failed to update attendance");
    } finally {
      setSavingEdit(false);
    }
  };

  // Desk Scanner: Management scans staff card to mark Check-In or Check-Out
  const handleDeskScan = async (scannedRaw: string) => {
    if (!scannedRaw || !scannedRaw.trim()) return;
    setScanning(true);
    setLastScanResult(null);

    let staffId = scannedRaw.trim();
    if (staffId.includes("/staff/")) {
      const parts = staffId.split("/staff/")[1].split(/[/?#]/);
      staffId = parts[0];
    } else if (staffId.includes("staffId=")) {
      staffId = staffId.split("staffId=")[1].split("&")[0];
    } else if (staffId.startsWith("360ATTEND:")) {
      staffId = staffId.replace("360ATTEND:", "");
    }

    const matchedStaff = staff.find(
      (s) => s.$id === staffId || s._id === staffId || s.employeeId?.toLowerCase() === staffId.toLowerCase(),
    );
    const targetId = matchedStaff?.$id || matchedStaff?._id || staffId;

    try {
      const res = await apiRequest(`/api/staff/${encodeURIComponent(targetId)}/attend`, {
        method: "POST",
        body: JSON.stringify({ scanMethod: "desk_scanner" }),
      });

      setLastScanResult({
        success: true,
        message: res.message || "Attendance recorded successfully!",
        staffName: res.member?.name || matchedStaff?.name || "Staff",
        action:
          res.action === "on_leave"
            ? "On Approved Leave"
            : res.action === "checked_out"
              ? "Check-Out"
              : res.action === "already_completed"
                ? "Already Completed"
                : "Check-In",
      });
      setScanInput("");
      fetchData();
    } catch (err: any) {
      setLastScanResult({
        success: false,
        message: err.message || "Failed to record attendance. Staff not found, inactive, or unauthorized.",
      });
    } finally {
      setScanning(false);
    }
  };

  const presentCount = records.filter((r) => (r.status || "").toLowerCase() === "present").length;
  const absentCount = records.filter((r) => (r.status || "").toLowerCase() === "absent").length;
  const lateCount = records.filter((r) => (r.status || "").toLowerCase() === "late").length;
  const leaveCount = records.filter((r) => (r.status || "").toLowerCase() === "leave").length;
  const offCount = records.filter((r) => (r.status || "").toLowerCase() === "off").length;

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#64748B", fontWeight: 600 }}>From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 13, color: "#64748B", fontWeight: 600 }}>To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={inputStyle}
            />
          </div>
          <button
            onClick={fetchData}
            style={{ ...buttonStyle, background: "#334155", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <RefreshCw size={14} className={loading ? "spin" : ""} /> Refresh
          </button>
          <button
            onClick={generatePDF}
            disabled={exportingPdf}
            style={{
              ...buttonStyle,
              background: "#10B981",
              opacity: exportingPdf ? 0.7 : 1,
              cursor: exportingPdf ? "not-allowed" : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <FileDown size={14} />
            {exportingPdf ? "Generating..." : "Export PDF"}
          </button>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={() => {
              setShowWaModal(true);
              fetchWaScanners();
            }}
            style={{
              ...buttonStyle,
              background: "linear-gradient(135deg, #16A34A 0%, #15803D 100%)",
              color: "#fff",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              boxShadow: "0 4px 12px rgba(22,163,74,0.28)",
            }}
          >
            <MessageCircle size={16} />
            WhatsApp Scanners ({waScanners.filter((s) => s.active).length})
          </button>

          <button
            onClick={() => {
              setShowScannerModal(true);
              setLastScanResult(null);
            }}
            style={{
              ...buttonStyle,
              background: "linear-gradient(135deg, #FF7F50 0%, #EA580C 100%)",
              color: "#fff",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              boxShadow: "0 4px 12px rgba(255,127,80,0.3)",
            }}
          >
            <ScanLine size={16} /> Desk Attendance Scanner
          </button>

          <button
            onClick={() => setShowSettingsModal(true)}
            style={{
              ...buttonStyle,
              background: "linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)",
              color: "#fff",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              boxShadow: "0 4px 12px rgba(79,70,229,0.28)",
            }}
          >
            <Settings size={16} /> Rules & Settings
          </button>

          <button
            onClick={() => setShowMarkForm(!showMarkForm)}
            style={{ ...buttonStyle, background: "#1E293B" }}
          >
            {showMarkForm ? "Close Form" : "Manual Entry"}
          </button>
        </div>
      </header>

      {/* Quick Attendance Stat Metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
        <div style={metricBoxStyle}>
          <div style={{ fontSize: 11, color: "#64748B", fontWeight: 700, textTransform: "uppercase" }}>Total Records</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#0F172A", marginTop: 4 }}>{records.length}</div>
        </div>
        <div style={{ ...metricBoxStyle, borderLeft: "4px solid #10B981" }}>
          <div style={{ fontSize: 11, color: "#059669", fontWeight: 700, textTransform: "uppercase" }}>Present</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#10B981", marginTop: 4 }}>{presentCount}</div>
        </div>
        <div style={{ ...metricBoxStyle, borderLeft: "4px solid #F59E0B" }}>
          <div style={{ fontSize: 11, color: "#D97706", fontWeight: 700, textTransform: "uppercase" }}>Late</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#F59E0B", marginTop: 4 }}>{lateCount}</div>
        </div>
        <div style={{ ...metricBoxStyle, borderLeft: "4px solid #EF4444" }}>
          <div style={{ fontSize: 11, color: "#DC2626", fontWeight: 700, textTransform: "uppercase" }}>Absent</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#EF4444", marginTop: 4 }}>{absentCount}</div>
        </div>
        <div style={{ ...metricBoxStyle, borderLeft: "4px solid #3B82F6" }}>
          <div style={{ fontSize: 11, color: "#2563EB", fontWeight: 700, textTransform: "uppercase" }}>On Leave</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#3B82F6", marginTop: 4 }}>{leaveCount}</div>
        </div>
        <div style={{ ...metricBoxStyle, borderLeft: "4px solid #8B5CF6" }}>
          <div style={{ fontSize: 11, color: "#7C3AED", fontWeight: 700, textTransform: "uppercase" }}>Free Day / Off</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#8B5CF6", marginTop: 4 }}>{offCount}</div>
        </div>
      </div>

      {error && (
        <p style={{ color: "#DC2626", background: "#FEE2E2", padding: 12, borderRadius: 8, margin: 0, fontWeight: 600 }}>
          {error}
        </p>
      )}

      {successMsg && (
        <p style={{ color: "#059669", background: "#D1FAE5", padding: 12, borderRadius: 8, margin: 0, fontWeight: 600 }}>
          {successMsg}
        </p>
      )}

      {/* Manual Entry Form with Exact Check-In & Check-Out Time */}
      {showMarkForm && (
        <form onSubmit={handleMarkAttendance} style={cardStyle}>
          <h3 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 800, color: "#0F172A" }}>
            Manual Attendance Entry (Exact Check-In &amp; Check-Out Time · WAT)
          </h3>
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <label style={labelColStyle}>
              <span>Staff Member *</span>
              <select
                required
                value={markForm.staffId}
                onChange={(e) => setMarkForm({ ...markForm, staffId: e.target.value })}
                style={inputStyle}
              >
                <option value="">Select Staff Member</option>
                {staff
                  .filter((s) => s.active !== false)
                  .map((s) => (
                    <option key={s.$id} value={s.$id}>
                      {s.name} {s.employeeId ? `(${s.employeeId})` : ""}
                    </option>
                  ))}
              </select>
            </label>
            <label style={labelColStyle}>
              <span>Status</span>
              <select
                value={markForm.status}
                onChange={(e) => setMarkForm({ ...markForm, status: e.target.value })}
                style={inputStyle}
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="leave">On Leave</option>
                <option value="off">Free Day / Day Off</option>
              </select>
            </label>
            <label style={labelColStyle}>
              <span>Date</span>
              <input
                type="date"
                value={markForm.date}
                onChange={(e) => setMarkForm({ ...markForm, date: e.target.value })}
                style={inputStyle}
              />
            </label>
            <label style={labelColStyle}>
              <span>Exact Check-In Time (optional — auto now)</span>
              <input
                type="time"
                step="1"
                value={markForm.checkInTime}
                onChange={(e) => setMarkForm({ ...markForm, checkInTime: e.target.value })}
                style={inputStyle}
              />
            </label>
            <label style={labelColStyle}>
              <span>Exact Check-Out Time (optional)</span>
              <input
                type="time"
                step="1"
                value={markForm.checkOutTime}
                onChange={(e) => setMarkForm({ ...markForm, checkOutTime: e.target.value })}
                style={inputStyle}
              />
            </label>
            <label style={labelColStyle}>
              <span>Notes / Location</span>
              <input
                placeholder="Notes / Location (optional)"
                value={markForm.notes}
                onChange={(e) => setMarkForm({ ...markForm, notes: e.target.value })}
                style={inputStyle}
              />
            </label>
          </div>
          <button type="submit" disabled={loading} style={{ ...buttonStyle, marginTop: 16 }}>
            {loading ? "Saving..." : "Save Attendance Record"}
          </button>
        </form>
      )}

      {/* Attendance Table */}
      <div style={cardStyle}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 880 }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #F1F5F9", textAlign: "left" }}>
                <th style={tableHeaderStyle}>Staff Member</th>
                <th style={tableHeaderStyle}>Date</th>
                <th style={tableHeaderStyle}>Status</th>
                <th style={tableHeaderStyle}>Exact Check-In (WAT)</th>
                <th style={tableHeaderStyle}>Exact Check-Out (WAT)</th>
                <th style={tableHeaderStyle}>Duration</th>
                <th style={tableHeaderStyle}>Recorded By / Source</th>
                <th style={tableHeaderStyle}>Notes</th>
                <th style={{ ...tableHeaderStyle, textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const sObj = getStaffObj(r.staffId);
                const recId = r.$id || r._id || "";
                const methodBadge = getMethodLabel(r.scanMethod);
                const exactIn = formatExactTime(r.checkInTime, r.checkInAt);
                const exactOut = formatExactTime(r.checkOutTime, r.checkOutAt);
                const canQuickCheckOut = Boolean(r.checkInTime && !r.checkOutTime);

                return (
                  <tr key={recId} style={{ borderBottom: "1px solid #F8FAFC" }}>
                    <td style={tableCellStyle}>
                      <div style={{ fontWeight: 800, color: "#0F172A", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span>{sObj?.name || "Unknown Staff"}</span>
                        {(r.status || "").toLowerCase() === "leave" && (
                          <span style={{ fontSize: 9.5, fontWeight: 800, background: "#DBEAFE", color: "#1D4ED8", padding: "1px 6px", borderRadius: 999 }}>
                            ON LEAVE
                          </span>
                        )}
                        {(r.status || "").toLowerCase() === "off" && (
                          <span style={{ fontSize: 9.5, fontWeight: 800, background: "#F3E8FF", color: "#7E22CE", padding: "1px 6px", borderRadius: 999 }}>
                            DAY OFF
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                        {sObj?.employeeId ? `${sObj.employeeId} · ` : ""}
                        {sObj?.department || "General"}
                      </div>
                      {sObj?.phone && (
                        <a
                          href={`tel:${sObj.phone}`}
                          style={{
                            fontSize: 11,
                            color: "#2563EB",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            marginTop: 2,
                            fontWeight: 600,
                          }}
                        >
                          <Phone size={10} /> {sObj.phone}
                        </a>
                      )}
                    </td>
                    <td style={{ ...tableCellStyle, color: "#475569", fontWeight: 600, whiteSpace: "nowrap" }}>
                      {r.date}
                    </td>
                    <td style={tableCellStyle}>
                      <span
                        style={{
                          color: getStatusColor(r.status),
                          background: getStatusColor(r.status) + "18",
                          border: `1px solid ${getStatusColor(r.status)}40`,
                          padding: "3px 10px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                        }}
                      >
                        {r.status || "Present"}
                      </span>
                    </td>
                    <td style={{ ...tableCellStyle, whiteSpace: "nowrap" }}>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontFamily: "monospace",
                          fontWeight: 800,
                          fontSize: 12.5,
                          color: r.checkInTime ? "#047857" : "#94A3B8",
                          background: r.checkInTime ? "#ECFDF5" : "transparent",
                          padding: r.checkInTime ? "4px 8px" : 0,
                          borderRadius: 6,
                        }}
                      >
                        {r.checkInTime && <Clock size={12} />}
                        {exactIn}
                      </div>
                    </td>
                    <td style={{ ...tableCellStyle, whiteSpace: "nowrap" }}>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontFamily: "monospace",
                          fontWeight: 800,
                          fontSize: 12.5,
                          color: r.checkOutTime ? "#B91C1C" : "#94A3B8",
                          background: r.checkOutTime ? "#FEF2F2" : "transparent",
                          padding: r.checkOutTime ? "4px 8px" : 0,
                          borderRadius: 6,
                        }}
                      >
                        {r.checkOutTime && <Clock size={12} />}
                        {exactOut}
                      </div>
                    </td>
                    <td style={{ ...tableCellStyle, fontWeight: 700, color: "#334155", whiteSpace: "nowrap" }}>
                      {computeDuration(r)}
                    </td>
                    <td style={tableCellStyle}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#0F172A", display: "flex", alignItems: "center", gap: 4 }}>
                        {r.scanMethod === "whatsapp_bot" ? <MessageCircle size={12} color="#15803D" /> : <ShieldCheck size={12} color="#64748B" />}
                        {r.checkedInBy?.name || r.checkedOutBy?.name || "Admin"}
                      </div>
                      <span
                        style={{
                          display: "inline-block",
                          marginTop: 3,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: 999,
                          background: methodBadge.bg,
                          color: methodBadge.color,
                        }}
                      >
                        {methodBadge.text}
                      </span>
                    </td>
                    <td style={{ ...tableCellStyle, color: "#64748B", fontSize: 12, maxWidth: 180 }}>
                      {r.notes || r.location || "—"}
                    </td>
                    <td style={{ ...tableCellStyle, textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                        {canQuickCheckOut && (
                          <button
                            onClick={() => handleQuickCheckOut(r)}
                            disabled={checkingOutId === recId}
                            style={{
                              padding: "5px 10px",
                              borderRadius: 7,
                              border: "1px solid #FECACA",
                              background: "#FEF2F2",
                              color: "#DC2626",
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                            title="Log exact Check-Out time right now"
                          >
                            <LogOutIcon size={12} />
                            {checkingOutId === recId ? "..." : "Check Out"}
                          </button>
                        )}
                        <button
                          onClick={() => openEditModal(r)}
                          style={{
                            padding: "5px 9px",
                            borderRadius: 7,
                            border: "1px solid #CBD5E1",
                            background: "#F8FAFC",
                            color: "#334155",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                          title="Edit exact check-in / check-out times"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {records.length === 0 && !loading && (
                <tr>
                  <td colSpan={9} style={{ padding: 48, textAlign: "center", color: "#94A3B8" }}>
                    No attendance records found for this period. Use the Desk Scanner, WhatsApp Bot, or Manual Entry.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── EDIT EXACT TIMES MODAL ─── */}
      {editingRecord && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.7)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <form
            onSubmit={handleSaveEdit}
            style={{
              background: "#FFFFFF",
              borderRadius: 18,
              maxWidth: 460,
              width: "100%",
              padding: 24,
              boxShadow: "0 24px 50px rgba(0,0,0,0.25)",
              display: "grid",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#0F172A" }}>
                  Edit Exact Attendance Times
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
                  {getStaffName(editingRecord.staffId)} · {editingRecord.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                style={{ background: "#F1F5F9", border: "none", borderRadius: "50%", width: 30, height: 30, cursor: "pointer" }}
              >
                <X size={16} color="#64748B" />
              </button>
            </div>

            <label style={labelColStyle}>
              <span>Status</span>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} style={inputStyle}>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="leave">On Leave</option>
                <option value="off">Free Day / Day Off</option>
              </select>
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={labelColStyle}>
                <span>Exact Check-In (HH:MM:SS)</span>
                <input
                  type="time"
                  step="1"
                  value={editCheckIn}
                  onChange={(e) => setEditCheckIn(e.target.value)}
                  style={inputStyle}
                />
              </label>
              <label style={labelColStyle}>
                <span>Exact Check-Out (HH:MM:SS)</span>
                <input
                  type="time"
                  step="1"
                  value={editCheckOut}
                  onChange={(e) => setEditCheckOut(e.target.value)}
                  style={inputStyle}
                />
              </label>
            </div>

            <label style={labelColStyle}>
              <span>Notes</span>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Notes or reason for adjustment"
                style={inputStyle}
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                style={{ ...buttonStyle, background: "#E2E8F0", color: "#334155" }}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} style={buttonStyle}>
                {savingEdit ? "Saving..." : "Save Exact Times"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── DESK SCANNER MODAL ─── */}
      {showScannerModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 20,
              maxWidth: 480,
              width: "100%",
              padding: 24,
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              border: "1px solid #E2E8F0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: "#FFF2EA", color: "#FF7F50", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <ScanLine size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "#0F172A" }}>
                    Attendance Desk Scanner
                  </h3>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
                    Management-only checkpoint terminal (Exact WAT time)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowScannerModal(false)}
                style={{ background: "#F1F5F9", border: "none", borderRadius: "50%", width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={18} color="#64748B" />
              </button>
            </div>

            <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.4, margin: "0 0 16px" }}>
              Scan the Staff ID card with your barcode scanner or paste the Staff QR URL / Employee ID below. Exact Check-In or Check-Out time will be recorded under your management account.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDeskScan(scanInput);
              }}
              style={{ display: "flex", gap: 8, marginBottom: 16 }}
            >
              <input
                autoFocus
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Scan or paste Staff QR data / Employee ID..."
                style={{ ...inputStyle, flex: 1, fontSize: 14 }}
              />
              <button
                type="submit"
                disabled={scanning || !scanInput.trim()}
                style={{
                  ...buttonStyle,
                  background: "#FF7F50",
                  whiteSpace: "nowrap",
                  opacity: scanning || !scanInput.trim() ? 0.6 : 1,
                }}
              >
                {scanning ? "Recording..." : "Check In/Out"}
              </button>
            </form>

            {lastScanResult && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: lastScanResult.success ? "#ECFDF5" : "#FEF2F2",
                  border: `1px solid ${lastScanResult.success ? "#A7F3D0" : "#FECACA"}`,
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                }}
              >
                {lastScanResult.success ? (
                  <CheckCircle2 size={24} color="#10B981" style={{ flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <AlertCircle size={24} color="#EF4444" style={{ flexShrink: 0, marginTop: 2 }} />
                )}
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14, color: lastScanResult.success ? "#065F46" : "#991B1B" }}>
                    {lastScanResult.success ? `${lastScanResult.action}: ${lastScanResult.staffName}` : "Scan Failed"}
                  </div>
                  <div style={{ fontSize: 12, color: lastScanResult.success ? "#047857" : "#B91C1C", marginTop: 2 }}>
                    {lastScanResult.message}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WhatsApp Attendance Scanners Assignment Modal */}
      {showWaModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 20,
              maxWidth: 620,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 24,
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              border: "1px solid #E2E8F0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: "#DCFCE7",
                    color: "#15803D",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <MessageCircle size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "#0F172A" }}>
                    WhatsApp Attendance Scanners
                  </h3>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
                    Assigned staff text &ldquo;Hi&rdquo; to the 360 WhatsApp Bot to open the 1-tap QR camera scanner
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowWaModal(false)}
                style={{
                  background: "#F1F5F9",
                  border: "none",
                  borderRadius: "50%",
                  width: 32,
                  height: 32,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} color="#64748B" />
              </button>
            </div>

            <form
              onSubmit={handleAssignWaScanner}
              style={{
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: 14,
                padding: 16,
                marginBottom: 18,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: "#0F172A", display: "flex", alignItems: "center", gap: 6 }}>
                <UserPlus size={15} color="#16A34A" /> Assign Staff / WhatsApp Number
              </div>

              <label style={labelColStyle}>
                Pick Existing Staff (Optional — auto-fills fields below)
                <select
                  value={waSelectedStaffId}
                  onChange={(e) => handleSelectStaffForWa(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">-- Enter manually or select staff --</option>
                  {staff.map((s) => (
                    <option key={s.$id || s._id} value={s.$id || s._id}>
                      {s.name} {s.department ? `(${s.department})` : ""} {s.phone ? `— ${s.phone}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={labelColStyle}>
                  Officer Name *
                  <input
                    type="text"
                    required
                    value={waName}
                    onChange={(e) => setWaName(e.target.value)}
                    placeholder="e.g. Musa Ibrahim"
                    style={inputStyle}
                  />
                </label>
                <label style={labelColStyle}>
                  WhatsApp Phone Number *
                  <input
                    type="tel"
                    required
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                    placeholder="e.g. 08031234567 or +234..."
                    style={inputStyle}
                  />
                </label>
              </div>

              <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                <label style={{ ...labelColStyle, flex: 1 }}>
                  Department / Post
                  <input
                    type="text"
                    value={waDept}
                    onChange={(e) => setWaDept(e.target.value)}
                    placeholder="e.g. Main Gate / HR Desk"
                    style={inputStyle}
                  />
                </label>
                <button
                  type="submit"
                  disabled={savingScanner}
                  style={{
                    ...buttonStyle,
                    background: "#16A34A",
                    color: "#fff",
                    whiteSpace: "nowrap",
                    height: 36,
                    opacity: savingScanner ? 0.65 : 1,
                  }}
                >
                  {savingScanner ? "Assigning..." : "Assign Scanner"}
                </button>
              </div>
            </form>

            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
                Authorized WhatsApp Scanners ({waScanners.length})
              </div>

              {loadingScanners ? (
                <div style={{ textAlign: "center", padding: 20, color: "#64748B", fontSize: 13 }}>
                  Loading scanners...
                </div>
              ) : waScanners.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: 24,
                    borderRadius: 12,
                    border: "1px dashed #CBD5E1",
                    color: "#64748B",
                    fontSize: 13,
                  }}
                >
                  No WhatsApp scanners assigned yet. Add a staff number above to enable 1-tap WhatsApp QR attendance scanning.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {waScanners.map((sc) => (
                    <div
                      key={sc._id || sc.$id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: sc.active ? "#F0FDF4" : "#F8FAFC",
                        border: `1px solid ${sc.active ? "#BBF7D0" : "#E2E8F0"}`,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontWeight: 800, fontSize: 14, color: "#0F172A" }}>
                            {sc.name}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 999,
                              background: sc.active ? "#16A34A" : "#94A3B8",
                              color: "#fff",
                            }}
                          >
                            {sc.active ? "ACTIVE" : "PAUSED"}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: "#475569", marginTop: 2, display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Phone size={12} /> {sc.phone}
                          </span>
                          {sc.department && <span>• {sc.department}</span>}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => handleToggleWaScanner(sc)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 8,
                            border: "1px solid #CBD5E1",
                            background: "#FFFFFF",
                            color: sc.active ? "#B45309" : "#15803D",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {sc.active ? "Pause" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveWaScanner(sc)}
                          title="Remove scanner"
                          style={{
                            padding: 7,
                            borderRadius: 8,
                            border: "1px solid #FECACA",
                            background: "#FEF2F2",
                            color: "#DC2626",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <AttendanceSettingsModal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        selectedDate={endDate}
        onChanged={() => {
          fetchData();
        }}
      />
    </div>
  );
}

const labelColStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 5,
  fontSize: 11.5,
  fontWeight: 700,
  color: "#475569",
};

const inputStyle: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid #CBD5E1",
  fontSize: 13,
  outline: "none",
  background: "#F8FAFC",
  color: "#0F172A",
};

const buttonStyle: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: 8,
  border: "none",
  background: "#FF7F50",
  color: "#fff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  transition: "all 0.15s ease",
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  padding: 20,
  borderRadius: 16,
  boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
  border: "1px solid #E2E8F0",
};

const metricBoxStyle: React.CSSProperties = {
  background: "#fff",
  padding: "16px 20px",
  borderRadius: 12,
  border: "1px solid #E2E8F0",
  boxShadow: "0 2px 6px rgba(0,0,0,0.02)",
};

const tableHeaderStyle: React.CSSProperties = {
  padding: "12px 12px",
  color: "#64748B",
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: 0.7,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
};

const tableCellStyle: React.CSSProperties = {
  padding: "13px 12px",
  fontSize: 13,
  verticalAlign: "top",
};
