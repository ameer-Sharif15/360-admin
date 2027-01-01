"use client";
import { uiConfirm } from "./ConfirmDialogHost";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../lib/api";
import {
  Users,
  Plus,
  Edit3,
  Trash2,
  UserPlus,
  UserMinus,
  Send,
  X,
  Search,
  RefreshCw,
  Check,
} from "lucide-react";

interface GroupChat {
  _id: string;
  name?: string;
  participants: any[];
  lastMessage?: { content?: string; createdAt?: string };
  updatedAt?: string;
}

interface AdminGroupsManagerProps {
  open: boolean;
  onClose: () => void;
  contacts: Array<{
    _id: string;
    displayName?: string;
    username?: string;
    role?: string;
    email?: string;
  }>;
}

export default function AdminGroupsManager({
  open,
  onClose,
  contacts,
}: AdminGroupsManagerProps) {
  const [groups, setGroups] = useState<GroupChat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState<GroupChat | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [sending, setSending] = useState(false);

  // Create group state
  const [creating, setCreating] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newMemberIds, setNewMemberIds] = useState<string[]>([]);

  // Edit group state
  const [editingName, setEditingName] = useState(false);
  const [editNameVal, setEditNameVal] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const flash = (text: string) => {
    setBanner(text);
    setTimeout(() => setBanner(null), 3000);
  };

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<any>("/api/chats/groups");
      const list: GroupChat[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.documents)
          ? data.documents
          : [];
      setGroups(list);
      setSelectedGroup((prev) => {
        if (!prev) return list[0] || null;
        return list.find((g) => g._id === prev._id) || list[0] || null;
      });
    } catch (_) {
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (chatId: string) => {
    setLoadingMsgs(true);
    try {
      const data = await apiRequest<any[]>(`/api/chats/message/${chatId}`);
      setMessages(Array.isArray(data) ? data : []);
    } catch (_) {
      setMessages([]);
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadGroups();
  }, [open, loadGroups]);

  useEffect(() => {
    if (open && selectedGroup?._id) {
      loadMessages(selectedGroup._id);
      setEditNameVal(selectedGroup.name || "");
      setEditingName(false);
    }
  }, [open, selectedGroup?._id, loadMessages]);

  const participantIds = useMemo(() => {
    if (!selectedGroup) return new Set<string>();
    return new Set(
      (selectedGroup.participants || []).map((p: any) =>
        typeof p === "object" ? String(p._id || p.$id || "") : String(p),
      ),
    );
  }, [selectedGroup]);

  const availableToAdd = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return contacts.filter((c) => {
      if (participantIds.has(String(c._id))) return false;
      if (!q) return true;
      return `${c.displayName || ""} ${c.username || ""} ${c.role || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [contacts, participantIds, memberSearch]);

  const handleCreateGroup = async () => {
    if (!newGroupName.trim() || newMemberIds.length === 0) return;
    setBusy(true);
    try {
      const created = await apiRequest<GroupChat>("/api/chats/group", {
        method: "POST",
        body: JSON.stringify({
          name: newGroupName.trim(),
          users: newMemberIds,
        }),
      });
      setNewGroupName("");
      setNewMemberIds([]);
      setCreating(false);
      await loadGroups();
      if (created?._id) setSelectedGroup(created);
      flash("Group created!");
    } catch (err: any) {
      flash(err?.message || "Failed to create group");
    } finally {
      setBusy(false);
    }
  };

  const handleRenameGroup = async () => {
    if (!selectedGroup || !editNameVal.trim()) return;
    setBusy(true);
    try {
      const updated = await apiRequest<GroupChat>(
        `/api/chats/${selectedGroup._id}`,
        {
          method: "PUT",
          body: JSON.stringify({ name: editNameVal.trim() }),
        },
      );
      setSelectedGroup(updated);
      setGroups((prev) =>
        prev.map((g) => (g._id === updated._id ? updated : g)),
      );
      setEditingName(false);
      flash("Group renamed!");
    } catch (err: any) {
      flash(err?.message || "Rename failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (userId: string) => {
    if (!selectedGroup) return;
    setBusy(true);
    try {
      const updated = await apiRequest<GroupChat>(
        `/api/chats/${selectedGroup._id}/participants`,
        {
          method: "POST",
          body: JSON.stringify({ userId }),
        },
      );
      setSelectedGroup(updated);
      setGroups((prev) =>
        prev.map((g) => (g._id === updated._id ? updated : g)),
      );
      flash("Member added!");
    } catch (err: any) {
      flash(err?.message || "Failed to add member");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!selectedGroup) return;
    setBusy(true);
    try {
      const updated = await apiRequest<GroupChat>(
        `/api/chats/${selectedGroup._id}/participants/${userId}`,
        { method: "DELETE" },
      );
      setSelectedGroup(updated);
      setGroups((prev) =>
        prev.map((g) => (g._id === updated._id ? updated : g)),
      );
      flash("Member removed!");
    } catch (err: any) {
      flash(err?.message || "Failed to remove member");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!selectedGroup) return;
    if (!await uiConfirm(`Delete group "${selectedGroup.name || "Group"}" and all its messages?`)) {
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/chats/${selectedGroup._id}`, { method: "DELETE" });
      setGroups((prev) => prev.filter((g) => g._id !== selectedGroup._id));
      setSelectedGroup(null);
      setMessages([]);
      flash("Group deleted!");
    } catch (err: any) {
      flash(err?.message || "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const handleSendGroupMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !msgText.trim() || sending) return;
    setSending(true);
    try {
      const sent = await apiRequest<any>("/api/chats/message", {
        method: "POST",
        body: JSON.stringify({
          chatId: selectedGroup._id,
          content: msgText.trim(),
        }),
      });
      setMessages((prev) => [...prev, sent]);
      setMsgText("");
    } catch (err: any) {
      flash(err?.message || "Send failed");
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,0.65)",
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 18,
          width: "100%",
          maxWidth: 1120,
          height: "84vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#0F172A",
            color: "#fff",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Users size={20} color="#FF7F50" />
            <div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>
                Group Chats Management ({groups.length})
              </div>
              <div style={{ fontSize: 11.5, color: "#94A3B8" }}>
                Create groups, rename, add/remove members, and chat in real time
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              onClick={() => setCreating((v) => !v)}
              style={{
                background: "#FF7F50",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "7px 12px",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Plus size={14} /> {creating ? "Back" : "New Group"}
            </button>
            <button
              onClick={loadGroups}
              style={{
                background: "#1E293B",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: 7,
                cursor: "pointer",
              }}
            >
              <RefreshCw size={15} />
            </button>
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                color: "#CBD5E1",
                border: "none",
                cursor: "pointer",
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {banner && (
          <div
            style={{
              background: "#ECFDF5",
              color: "#065F46",
              padding: "8px 18px",
              fontSize: 12,
              fontWeight: 700,
              borderBottom: "1px solid #A7F3D0",
            }}
          >
            {banner}
          </div>
        )}

        {creating ? (
          <div style={{ padding: 20, overflowY: "auto", flex: 1 }}>
            <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 800 }}>
              Create New Staff Group
            </h3>
            <input
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Group name (e.g. Reception Shift, Management Team)"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid #CBD5E1",
                marginBottom: 14,
                fontSize: 13,
              }}
            />
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: "#475569" }}>
              Select Members ({newMemberIds.length} selected)
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: 8,
                maxHeight: 320,
                overflowY: "auto",
                marginBottom: 16,
              }}
            >
              {contacts.map((c) => {
                const picked = newMemberIds.includes(c._id);
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() =>
                      setNewMemberIds((prev) =>
                        picked ? prev.filter((id) => id !== c._id) : [...prev, c._id],
                      )
                    }
                    style={{
                      textAlign: "left",
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: `1.5px solid ${picked ? "#FF7F50" : "#E2E8F0"}`,
                      background: picked ? "#FFF7ED" : "#F8FAFC",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 12.5, color: "#0F172A" }}>
                        {c.displayName || c.username}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748B" }}>{c.role}</div>
                    </div>
                    {picked && <Check size={14} color="#EA580C" />}
                  </button>
                );
              })}
            </div>
            <button
              disabled={busy || !newGroupName.trim() || newMemberIds.length === 0}
              onClick={handleCreateGroup}
              style={{
                background: "#059669",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: "10px 18px",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {busy ? "Creating..." : "Create Group"}
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "260px 1fr 290px", flex: 1, minHeight: 0 }}>
            {/* Left: Groups List */}
            <div style={{ borderRight: "1px solid #E2E8F0", overflowY: "auto", background: "#FAFBFD", padding: 10 }}>
              {loading ? (
                <div style={{ padding: 20, fontSize: 12, color: "#64748B" }}>Loading groups...</div>
              ) : groups.length === 0 ? (
                <div style={{ padding: 20, fontSize: 12, color: "#64748B" }}>No group chats yet.</div>
              ) : (
                groups.map((g) => {
                  const active = selectedGroup?._id === g._id;
                  return (
                    <button
                      key={g._id}
                      onClick={() => setSelectedGroup(g)}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: `1px solid ${active ? "#FF7F50" : "transparent"}`,
                        background: active ? "#FFF7ED" : "transparent",
                        cursor: "pointer",
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 13, color: "#0F172A" }}>
                        {g.name || "Group Chat"}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                        {(g.participants || []).length} members
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Center: Live Group Chat */}
            <div style={{ display: "flex", flexDirection: "column", minHeight: 0, borderRight: "1px solid #E2E8F0" }}>
              {selectedGroup ? (
                <>
                  <div
                    style={{
                      padding: "12px 16px",
                      borderBottom: "1px solid #E2E8F0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "#F8FAFC",
                      gap: 8,
                    }}
                  >
                    {editingName ? (
                      <div style={{ display: "flex", gap: 6, flex: 1 }}>
                        <input
                          value={editNameVal}
                          onChange={(e) => setEditNameVal(e.target.value)}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: "1px solid #CBD5E1",
                            fontSize: 13,
                          }}
                        />
                        <button
                          onClick={handleRenameGroup}
                          disabled={busy}
                          style={{
                            background: "#059669",
                            color: "#fff",
                            border: "none",
                            borderRadius: 8,
                            padding: "6px 10px",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingName(false)}
                          style={{
                            background: "#E2E8F0",
                            border: "none",
                            borderRadius: 8,
                            padding: "6px 10px",
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 14, color: "#0F172A" }}>
                            {selectedGroup.name || "Group Chat"}
                          </div>
                          <div style={{ fontSize: 11, color: "#64748B" }}>
                            {(selectedGroup.participants || []).length} participants
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            onClick={() => setEditingName(true)}
                            title="Rename Group"
                            style={{
                              background: "#EFF6FF",
                              color: "#1D4ED8",
                              border: "none",
                              borderRadius: 8,
                              padding: "6px 10px",
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <Edit3 size={13} /> Rename
                          </button>
                          <button
                            onClick={handleDeleteGroup}
                            title="Delete Group"
                            style={{
                              background: "#FEF2F2",
                              color: "#DC2626",
                              border: "none",
                              borderRadius: 8,
                              padding: "6px 10px",
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                    {loadingMsgs ? (
                      <div style={{ fontSize: 12, color: "#64748B" }}>Loading messages...</div>
                    ) : messages.length === 0 ? (
                      <div style={{ fontSize: 12, color: "#94A3B8", textAlign: "center", marginTop: 40 }}>
                        No messages yet in this group.
                      </div>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m._id}
                          style={{
                            background: "#F8FAFC",
                            border: "1px solid #E2E8F0",
                            borderRadius: 10,
                            padding: "8px 12px",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748B" }}>
                            <strong style={{ color: "#0F172A" }}>
                              {m.sender?.displayName || m.sender?.username || "Member"}
                            </strong>
                            <span>{m.createdAt ? new Date(m.createdAt).toLocaleTimeString() : ""}</span>
                          </div>
                          <div style={{ fontSize: 13, color: "#1E293B", marginTop: 3 }}>
                            {m.content}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={handleSendGroupMsg}
                    style={{
                      padding: 10,
                      borderTop: "1px solid #E2E8F0",
                      display: "flex",
                      gap: 8,
                    }}
                  >
                    <input
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Send message to group..."
                      style={{
                        flex: 1,
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: "1px solid #CBD5E1",
                        fontSize: 13,
                      }}
                    />
                    <button
                      type="submit"
                      disabled={sending || !msgText.trim()}
                      style={{
                        background: "#0F172A",
                        color: "#fff",
                        border: "none",
                        borderRadius: 10,
                        padding: "0 14px",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontWeight: 700,
                        fontSize: 12,
                      }}
                    >
                      <Send size={14} /> Send
                    </button>
                  </form>
                </>
              ) : (
                <div style={{ margin: "auto", color: "#94A3B8", fontSize: 13 }}>
                  Select a group to manage members or chat.
                </div>
              )}
            </div>

            {/* Right: Members Management (Add / Remove) */}
            <div style={{ overflowY: "auto", padding: 12, background: "#FAFBFD" }}>
              {selectedGroup ? (
                <>
                  <div style={{ fontWeight: 800, fontSize: 12, color: "#0F172A", textTransform: "uppercase", marginBottom: 8 }}>
                    Current Members ({(selectedGroup.participants || []).length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
                    {(selectedGroup.participants || []).map((p: any) => {
                      const pid = typeof p === "object" ? String(p._id || p.$id) : String(p);
                      const pname =
                        typeof p === "object"
                          ? p.displayName || p.username || "Member"
                          : contacts.find((c) => c._id === pid)?.displayName || pid;
                      return (
                        <div
                          key={pid}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "#fff",
                            border: "1px solid #E2E8F0",
                            borderRadius: 8,
                            padding: "7px 10px",
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#0F172A" }}>{pname}</div>
                          <button
                            disabled={busy}
                            onClick={() => handleRemoveMember(pid)}
                            title="Remove Member"
                            style={{
                              background: "#FEF2F2",
                              color: "#DC2626",
                              border: "none",
                              borderRadius: 6,
                              padding: "4px 7px",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                              fontSize: 11,
                              fontWeight: 700,
                            }}
                          >
                            <UserMinus size={12} /> Remove
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ fontWeight: 800, fontSize: 12, color: "#0F172A", textTransform: "uppercase", marginBottom: 6 }}>
                    Add Member
                  </div>
                  <div style={{ position: "relative", marginBottom: 8 }}>
                    <Search size={13} color="#94A3B8" style={{ position: "absolute", left: 9, top: 9 }} />
                    <input
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Search staff..."
                      style={{
                        width: "100%",
                        padding: "7px 10px 7px 28px",
                        borderRadius: 8,
                        border: "1px solid #CBD5E1",
                        fontSize: 12,
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {availableToAdd.slice(0, 15).map((c) => (
                      <div
                        key={c._id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          background: "#fff",
                          border: "1px solid #E2E8F0",
                          borderRadius: 8,
                          padding: "6px 10px",
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#0F172A" }}>
                            {c.displayName || c.username}
                          </div>
                          <div style={{ fontSize: 10.5, color: "#64748B" }}>{c.role}</div>
                        </div>
                        <button
                          disabled={busy}
                          onClick={() => handleAddMember(c._id)}
                          style={{
                            background: "#ECFDF5",
                            color: "#059669",
                            border: "none",
                            borderRadius: 6,
                            padding: "4px 8px",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          <UserPlus size={12} /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
