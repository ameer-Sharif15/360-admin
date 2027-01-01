"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Settings, X, Plus, Trash2, Clock, Play, UserCheck, ShieldAlert, Building2 } from "lucide-react";
import { apiRequest } from "../lib/api";

interface DeptRule {
  department: string;
  workStartTime: string;
  workEndTime: string;
  lateGraceMinutes: number;
}

interface StaffRule {
  staffId: string;
  staffName: string;
  employeeId?: string;
  workStartTime: string;
  workEndTime: string;
  lateGraceMinutes: number;
}

interface StaffOption {
  _id: string;
  name: string;
  employeeId?: string;
  department?: string;
  active?: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  selectedDate?: string;
  onChanged?: () => void;
}

function formatTime12h(hhmm: string, addMins = 0): string {
  const m = String(hhmm || "08:00").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm;
  const total = (Number(m[1]) * 60 + Number(m[2]) + addMins) % (24 * 60);
  const h24 = Math.floor(total / 60);
  const min = total % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
}

export default function AttendanceSettingsModal({ open, onClose, selectedDate, onChanged }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningAbsent, setRunningAbsent] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const [autoLateEnabled, setAutoLateEnabled] = useState(true);
  const [workStartTime, setWorkStartTime] = useState("08:00");
  const [workEndTime, setWorkEndTime] = useState("17:00");
  const [lateGraceMinutes, setLateGraceMinutes] = useState(15);
  const [autoAbsentEnabled, setAutoAbsentEnabled] = useState(true);
  const [autoAbsentTime, setAutoAbsentTime] = useState("23:00");
  const [minCheckoutMinutes, setMinCheckoutMinutes] = useState(120);
  const [departmentRules, setDepartmentRules] = useState<DeptRule[]>([]);
  const [staffRules, setStaffRules] = useState<StaffRule[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);

  // Quick add individual staff rule state
  const [pickStaffId, setPickStaffId] = useState("");
  const [pickStart, setPickStart] = useState("08:00");
  const [pickEnd, setPickEnd] = useState("17:00");
  const [pickGrace, setPickGrace] = useState(15);

  useEffect(() => {
    if (!open) return;
    setMsg(null);
    setLoading(true);
    Promise.all([
      apiRequest<any>("/api/staff/attendance/settings"),
      apiRequest<any>("/api/staff?all=true").catch(() => []),
    ])
      .then(([s, staffRes]) => {
        if (s) {
          setAutoLateEnabled(Boolean(s.autoLateEnabled ?? true));
          setWorkStartTime(s.workStartTime || "08:00");
          setWorkEndTime(s.workEndTime || "17:00");
          setLateGraceMinutes(Number(s.lateGraceMinutes ?? 15));
          setAutoAbsentEnabled(Boolean(s.autoAbsentEnabled ?? true));
          setAutoAbsentTime(s.autoAbsentTime || "23:00");
          setMinCheckoutMinutes(Number(s.minCheckoutMinutes ?? 120));
          setDepartmentRules(
            Array.isArray(s.departmentRules)
              ? s.departmentRules.map((r: any) => ({
                  department: r.department || "",
                  workStartTime: r.workStartTime || "08:00",
                  workEndTime: r.workEndTime || "17:00",
                  lateGraceMinutes: Number(r.lateGraceMinutes ?? 15),
                }))
              : []
          );
          setStaffRules(
            Array.isArray(s.staffRules)
              ? s.staffRules.map((r: any) => ({
                  staffId: String(r.staffId || ""),
                  staffName: r.staffName || "",
                  employeeId: r.employeeId || "",
                  workStartTime: r.workStartTime || "08:00",
                  workEndTime: r.workEndTime || "17:00",
                  lateGraceMinutes: Number(r.lateGraceMinutes ?? 15),
                }))
              : []
          );
        }
        const docs = Array.isArray(staffRes) ? staffRes : staffRes?.documents || [];
        setStaffList(
          docs
            .filter((st: any) => st.active !== false)
            .map((st: any) => ({
              _id: String(st._id || st.$id),
              name: st.name || "Unnamed Staff",
              employeeId: st.employeeId || "",
              department: st.department || "",
              active: st.active,
            }))
            .sort((a: StaffOption, b: StaffOption) => a.name.localeCompare(b.name))
        );
      })
      .catch((err: any) => setMsg({ text: err?.message || "Failed to load settings", type: "error" }))
      .finally(() => setLoading(false));
  }, [open]);

  const availableStaffForPicker = useMemo(() => {
    const used = new Set(staffRules.map((r) => r.staffId));
    return staffList.filter((s) => !used.has(s._id));
  }, [staffList, staffRules]);

  if (!open) return null;

  const handleAddStaffRule = () => {
    if (!pickStaffId) return;
    const found = staffList.find((s) => s._id === pickStaffId);
    if (!found) return;
    setStaffRules([
      ...staffRules,
      {
        staffId: found._id,
        staffName: found.name,
        employeeId: found.employeeId,
        workStartTime: pickStart || workStartTime,
        workEndTime: pickEnd || workEndTime,
        lateGraceMinutes: pickGrace,
      },
    ]);
    setPickStaffId("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await apiRequest("/api/staff/attendance/settings", {
        method: "PUT",
        body: JSON.stringify({
          autoLateEnabled,
          workStartTime,
          workEndTime,
          lateGraceMinutes,
          autoAbsentEnabled,
          autoAbsentTime,
          minCheckoutMinutes,
          departmentRules: departmentRules.filter((r) => r.department.trim()),
          staffRules: staffRules.filter((r) => r.staffId.trim()),
        }),
      });
      setMsg({ text: "Saved! New attendance rules are active immediately (past records untouched).", type: "success" });
      onChanged?.();
    } catch (err: any) {
      setMsg({ text: err?.message || "Failed to save settings", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleRunAbsentNow = async () => {
    setRunningAbsent(true);
    setMsg(null);
    try {
      const res = await apiRequest<any>("/api/staff/attendance/run-absent-check", {
        method: "POST",
        body: JSON.stringify({ date: selectedDate }),
      });
      setMsg({ text: res?.message || "Absent check completed", type: "success" });
      onChanged?.();
    } catch (err: any) {
      setMsg({ text: err?.message || "Absent check failed", type: "error" });
    } finally {
      setRunningAbsent(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", zIndex: 80,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        style={{
          background: "#fff", borderRadius: 20, width: "100%", maxWidth: 640,
          maxHeight: "92vh", overflowY: "auto", padding: 24,
          boxShadow: "0 24px 60px rgba(0,0,0,0.28)", display: "flex", flexDirection: "column", gap: 16,
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12, background: "#EEF2FF",
              display: "flex", alignItems: "center", justifyContent: "center", color: "#4F46E5",
            }}>
              <Settings size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: "#0F172A" }}>
                Attendance Rules &amp; Shift Settings
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
                Set check-in/out times, late cutoff, absent cutoff &amp; individual staff schedules.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ border: "none", background: "#F1F5F9", borderRadius: 8, padding: 6, cursor: "pointer" }}>
            <X size={16} color="#475569" />
          </button>
        </div>

        {msg && (
          <div style={{
            padding: "10px 14px", borderRadius: 12, fontSize: 12.5, fontWeight: 700,
            background: msg.type === "success" ? "#ECFDF5" : "#FEF2F2",
            color: msg.type === "success" ? "#065F46" : "#991B1B",
            border: `1px solid ${msg.type === "success" ? "#A7F3D0" : "#FECACA"}`,
          }}>
            {msg.text}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 32, textAlign: "center", color: "#64748B", fontSize: 13 }}>Loading attendance rules...</div>
        ) : (
          <>
            {/* 1. General Daily Shift Hours */}
            <div style={{ padding: 16, borderRadius: 14, background: "#F8FAFC", border: "1px solid #E2E8F0", display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontWeight: 900, fontSize: 13.5, color: "#0F172A", display: "flex", alignItems: "center", gap: 6 }}>
                  <Clock size={15} color="#EA580C" /> 1. General Shift Hours (Check-In &amp; Check-Out)
                </span>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={autoLateEnabled}
                    onChange={(e) => setAutoLateEnabled(e.target.checked)}
                    style={{ width: 16, height: 16 }}
                  />
                  Auto-Mark Late
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                    Check-In Time
                  </label>
                  <input
                    type="time"
                    value={workStartTime}
                    onChange={(e) => setWorkStartTime(e.target.value)}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 13, fontWeight: 700, background: "#fff" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                    Check-Out Time
                  </label>
                  <input
                    type="time"
                    value={workEndTime}
                    onChange={(e) => setWorkEndTime(e.target.value)}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 13, fontWeight: 700, background: "#fff" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                    Late Grace (Mins)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={lateGraceMinutes}
                    onChange={(e) => setLateGraceMinutes(Math.max(0, Number(e.target.value) || 0))}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #CBD5E1", fontSize: 13, fontWeight: 700, background: "#fff" }}
                  />
                </div>
              </div>

              <div style={{ padding: "8px 12px", borderRadius: 10, background: "#FFF7ED", border: "1px solid #FED7AA", fontSize: 12, color: "#9A3412", fontWeight: 600 }}>
                {autoLateEnabled ? (
                  <>
                    Any staff checking in after <strong>{formatTime12h(workStartTime, lateGraceMinutes)}</strong> will automatically be marked <strong>Late</strong>. Normal closing time: <strong>{formatTime12h(workEndTime)}</strong>.
                  </>
                ) : (
                  <>Automatic Late detection is currently paused — all check-ins will be marked Present.</>
                )}
              </div>
            </div>

            {/* 2. Prevent Accidental Double-Scan Check-Out */}
            <div style={{ padding: 16, borderRadius: 14, background: "#FFFBEB", border: "1px solid #FDE68A", display: "grid", gap: 10 }}>
              <div style={{ fontWeight: 900, fontSize: 13.5, color: "#92400E", display: "flex", alignItems: "center", gap: 6 }}>
                <ShieldAlert size={15} color="#D97706" /> 2. Wait Time Before Check-Out (Prevent Double-Scan)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
                <input
                  type="number"
                  min={0}
                  max={720}
                  value={minCheckoutMinutes}
                  onChange={(e) => setMinCheckoutMinutes(Math.max(0, Number(e.target.value) || 0))}
                  style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #FCD34D", fontSize: 13, fontWeight: 700, background: "#fff" }}
                />
                <div style={{ display: "flex", gap: 5 }}>
                  {[60, 120, 180, 240].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinCheckoutMinutes(m)}
                      style={{
                        padding: "7px 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 800, cursor: "pointer",
                        border: minCheckoutMinutes === m ? "1px solid #D97706" : "1px solid #FCD34D",
                        background: minCheckoutMinutes === m ? "#D97706" : "#fff",
                        color: minCheckoutMinutes === m ? "#fff" : "#92400E",
                      }}
                    >
                      {m / 60}h
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ fontSize: 11.5, color: "#78350F" }}>
                If scanned again within <strong>{Math.floor(minCheckoutMinutes / 60)}h {minCheckoutMinutes % 60}m</strong> of check-in, the scanner replies: <em>&ldquo;Just checked in! Please wait for check-out.&rdquo;</em>
              </div>
            </div>

            {/* 3. Individual Staff Schedule */}
            <div style={{ padding: 16, borderRadius: 14, background: "#F0F9FF", border: "1px solid #BAE6FD", display: "grid", gap: 10 }}>
              <div style={{ fontWeight: 900, fontSize: 13.5, color: "#0C4A6E", display: "flex", alignItems: "center", gap: 6 }}>
                <UserCheck size={15} color="#0284C7" /> 3. Set Particular Staff Check-In &amp; Check-Out
              </div>
              <div style={{ fontSize: 11.5, color: "#0369A1" }}>
                Give specific staff their own shift hours (overrides the general &amp; department shift times).
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1.6fr 0.9fr 0.9fr auto", gap: 6, alignItems: "end" }}>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#0369A1", marginBottom: 3 }}>Select Staff</label>
                  <select
                    value={pickStaffId}
                    onChange={(e) => setPickStaffId(e.target.value)}
                    style={{ width: "100%", padding: "8px 9px", borderRadius: 8, border: "1px solid #7DD3FC", fontSize: 12.5, background: "#fff", fontWeight: 600 }}
                  >
                    <option value="">-- Choose staff --</option>
                    {availableStaffForPicker.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.name} {st.department ? `(${st.department})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#0369A1", marginBottom: 3 }}>Check-In</label>
                  <input
                    type="time"
                    value={pickStart}
                    onChange={(e) => setPickStart(e.target.value)}
                    style={{ width: "100%", padding: "7px 8px", borderRadius: 8, border: "1px solid #7DD3FC", fontSize: 12, background: "#fff", fontWeight: 700 }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#0369A1", marginBottom: 3 }}>Check-Out</label>
                  <input
                    type="time"
                    value={pickEnd}
                    onChange={(e) => setPickEnd(e.target.value)}
                    style={{ width: "100%", padding: "7px 8px", borderRadius: 8, border: "1px solid #7DD3FC", fontSize: 12, background: "#fff", fontWeight: 700 }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddStaffRule}
                  disabled={!pickStaffId}
                  style={{
                    padding: "8px 12px", borderRadius: 8, border: "none",
                    background: pickStaffId ? "#0284C7" : "#94A3B8", color: "#fff",
                    fontSize: 12, fontWeight: 800, cursor: pickStaffId ? "pointer" : "not-allowed",
                    display: "inline-flex", alignItems: "center", gap: 4,
                  }}
                >
                  <Plus size={13} /> Add
                </button>
              </div>

              {staffRules.length > 0 && (
                <div style={{ display: "grid", gap: 6, marginTop: 4 }}>
                  {staffRules.map((rule, idx) => (
                    <div
                      key={rule.staffId}
                      style={{
                        display: "grid", gridTemplateColumns: "1.5fr 0.9fr 0.9fr auto", gap: 6, alignItems: "center",
                        padding: "8px 10px", borderRadius: 10, background: "#fff", border: "1px solid #BAE6FD",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: "#0F172A" }}>{rule.staffName || rule.staffId}</div>
                        {rule.employeeId && <div style={{ fontSize: 10.5, color: "#64748B" }}>{rule.employeeId}</div>}
                      </div>
                      <input
                        type="time"
                        value={rule.workStartTime}
                        onChange={(e) => {
                          const next = [...staffRules];
                          next[idx] = { ...next[idx], workStartTime: e.target.value };
                          setStaffRules(next);
                        }}
                        style={{ padding: "5px 7px", borderRadius: 7, border: "1px solid #CBD5E1", fontSize: 12, fontWeight: 700 }}
                      />
                      <input
                        type="time"
                        value={rule.workEndTime}
                        onChange={(e) => {
                          const next = [...staffRules];
                          next[idx] = { ...next[idx], workEndTime: e.target.value };
                          setStaffRules(next);
                        }}
                        style={{ padding: "5px 7px", borderRadius: 7, border: "1px solid #CBD5E1", fontSize: 12, fontWeight: 700 }}
                      />
                      <button
                        type="button"
                        onClick={() => setStaffRules(staffRules.filter((_, i) => i !== idx))}
                        style={{ border: "none", background: "#FEE2E2", color: "#DC2626", borderRadius: 7, padding: 6, cursor: "pointer" }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Department Shift Overrides */}
            <div style={{ padding: 14, borderRadius: 14, background: "#F8FAFC", border: "1px solid #E2E8F0", display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 800, fontSize: 13, color: "#0F172A", display: "flex", alignItems: "center", gap: 6 }}>
                  <Building2 size={14} color="#6366F1" /> 4. Department Shift Overrides (Optional)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDepartmentRules([...departmentRules, { department: "", workStartTime: "08:00", workEndTime: "17:00", lateGraceMinutes: 15 }])
                  }
                  style={{
                    border: "1px solid #CBD5E1", background: "#fff", borderRadius: 8, padding: "5px 10px",
                    fontSize: 11.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4,
                  }}
                >
                  <Plus size={12} /> Add Dept
                </button>
              </div>
              {departmentRules.length === 0 ? (
                <div style={{ fontSize: 11.5, color: "#94A3B8" }}>
                  No department overrides yet — all departments use the General Shift Hours above.
                </div>
              ) : (
                departmentRules.map((rule, idx) => (
                  <div key={idx} style={{ display: "grid", gridTemplateColumns: "1.3fr 0.9fr 0.9fr auto", gap: 6, alignItems: "center" }}>
                    <input
                      value={rule.department}
                      onChange={(e) => {
                        const next = [...departmentRules];
                        next[idx] = { ...next[idx], department: e.target.value };
                        setDepartmentRules(next);
                      }}
                      placeholder="e.g. Bar, Kitchen"
                      style={{ padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12, background: "#fff" }}
                    />
                    <input
                      type="time"
                      value={rule.workStartTime}
                      onChange={(e) => {
                        const next = [...departmentRules];
                        next[idx] = { ...next[idx], workStartTime: e.target.value };
                        setDepartmentRules(next);
                      }}
                      style={{ padding: "7px 8px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12, background: "#fff" }}
                    />
                    <input
                      type="time"
                      value={rule.workEndTime}
                      onChange={(e) => {
                        const next = [...departmentRules];
                        next[idx] = { ...next[idx], workEndTime: e.target.value };
                        setDepartmentRules(next);
                      }}
                      style={{ padding: "7px 8px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12, background: "#fff" }}
                    />
                    <button
                      type="button"
                      onClick={() => setDepartmentRules(departmentRules.filter((_, i) => i !== idx))}
                      style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* 5. Auto-Absent Section */}
            <div style={{ padding: 16, borderRadius: 14, background: "#FEF2F2", border: "1px solid #FECACA", display: "grid", gap: 10 }}>
              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
                <span style={{ fontWeight: 900, fontSize: 13.5, color: "#991B1B" }}>
                  5. Auto-Mark Absent if No Check-In
                </span>
                <input
                  type="checkbox"
                  checked={autoAbsentEnabled}
                  onChange={(e) => setAutoAbsentEnabled(e.target.checked)}
                  style={{ width: 17, height: 17 }}
                />
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, alignItems: "end" }}>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#991B1B", marginBottom: 4 }}>
                    Absent Cutoff Time (Default 11:00 PM)
                  </label>
                  <input
                    type="time"
                    value={autoAbsentTime}
                    onChange={(e) => setAutoAbsentTime(e.target.value)}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: 10, border: "1px solid #FCA5A5", fontSize: 13, fontWeight: 700, background: "#fff" }}
                  />
                </div>
                <button
                  type="button"
                  disabled={runningAbsent}
                  onClick={handleRunAbsentNow}
                  style={{
                    padding: "10px 12px", borderRadius: 10, border: "none",
                    background: "#DC2626", color: "#fff", fontSize: 12, fontWeight: 800,
                    cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5,
                  }}
                >
                  <Play size={12} /> {runningAbsent ? "Checking..." : "Run Absent Check Now"}
                </button>
              </div>
              <div style={{ fontSize: 11.5, color: "#7F1D1D" }}>
                If it passes <strong>{formatTime12h(autoAbsentTime)}</strong> without check-in, staff is automatically marked <strong>Absent</strong> (skips staff on Approved Leave or Free Day).
              </div>
            </div>

            <button
              disabled={saving}
              type="submit"
              style={{
                padding: "12px 16px", borderRadius: 12, border: "none",
                background: "linear-gradient(135deg, #4F46E5 0%, #2563EB 100%)",
                color: "#fff", fontWeight: 900, fontSize: 13.5, cursor: "pointer",
                boxShadow: "0 6px 16px rgba(37,99,235,0.28)",
              }}
            >
              {saving ? "Saving Rules..." : "Save Attendance Rules"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
