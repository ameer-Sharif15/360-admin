"use client";
import { uiConfirm } from "../../components/ConfirmDialogHost";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  ShieldCheck,
  Users,
  Plus,
  Search,
  Check,
  RotateCcw,
  Save,
  Trash2,
  Edit3,
  UserPlus,
  X,
  Lock,
  CheckSquare,
  Square,
  Layers,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "../../lib/api";
import {
  PERMISSION_CATALOG,
  ALL_PERMISSION_KEYS,
  getDefaultPermissionsForUser,
  getEffectivePermissions,
  getStaffProfileLabel,
  isFullAdmin,
  type PermissionDefinition,
} from "../../lib/permissions";

type ManagedUser = {
  _id?: string;
  $id?: string;
  id?: string;
  username?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  role?: string;
  supportType?: string;
  avatarUrl?: string;
  permissions?: string[];
  permissionsConfigured?: boolean;
  effectivePermissions?: string[];
  adminPanelAccess?: boolean;
  customRoleId?: string;
  customRoleName?: string;
};

type AccessRoleDoc = {
  _id?: string;
  $id?: string;
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  permissions: string[];
  adminPanelAccess: boolean;
  assignedCount?: number;
  assignedUsers?: ManagedUser[];
};

const MANAGEMENT_AND_STAFF_ROLES = new Set([
  "super_admin",
  "admin",
  "director",
  "general_manager",
  "manager",
  "management",
  "support",
  "reception",
  "kitchen",
  "services",
  "seller",
  "vendor",
  "staff",
]);

const EXECUTIVE_ROLES = new Set([
  "super_admin",
  "admin",
  "director",
  "general_manager",
  "manager",
  "management",
]);

const getUid = (u: ManagedUser): string => String(u._id || u.$id || u.id || "");
const getRoleId = (r: AccessRoleDoc): string => String(r._id || r.$id || r.id || "");

/**
 * Strictly includes ONLY management and staff accounts — ordinary customer accounts
 * (`role === 'user'` without staff/adminPanelAccess) are excluded.
 */
const isManagementOrStaffAccount = (u: ManagedUser): boolean => {
  const role = String(u.role || "user").toLowerCase().trim();
  const supportType = String(u.supportType || "").toLowerCase().trim();
  if (MANAGEMENT_AND_STAFF_ROLES.has(role)) return true;
  if (supportType.length > 0) return true;
  if (u.adminPanelAccess === true) return true;
  return false;
};

export default function AccessControlPage() {
  const [activeTab, setActiveTab] = useState<"users" | "roles">("users");
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<AccessRoleDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingStaff, setSyncingStaff] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Tab 1: Management & Staff User Matrix State
  const [searchQuery, setSearchQuery] = useState("");
  const [roleCategoryFilter, setRoleCategoryFilter] = useState<
    "all" | "executive" | "support" | "staff"
  >("all");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [draftPermissions, setDraftPermissions] = useState<Set<string>>(new Set());
  const [draftAdminAccess, setDraftAdminAccess] = useState<boolean>(false);
  const [draftCustomRoleId, setDraftCustomRoleId] = useState<string>("");
  const [draftCustomRoleName, setDraftCustomRoleName] = useState<string>("");
  const [savingUser, setSavingUser] = useState(false);

  // Tab 2: Create / Edit Custom Role Modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [roleAdminAccess, setRoleAdminAccess] = useState(true);
  const [rolePerms, setRolePerms] = useState<Set<string>>(new Set());
  const [savingRole, setSavingRole] = useState(false);

  // Assign Staff to Role Modal
  const [assignModalRole, setAssignModalRole] = useState<AccessRoleDoc | null>(null);
  const [assignSearch, setAssignSearch] = useState("");
  const [assignedSelection, setAssignedSelection] = useState<Set<string>>(new Set());
  const [savingAssign, setSavingAssign] = useState(false);

  // Group permission catalog by module
  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionDefinition[]>();
    for (const perm of PERMISSION_CATALOG) {
      if (!groups.has(perm.group)) groups.set(perm.group, []);
      groups.get(perm.group)!.push(perm);
    }
    return Array.from(groups.entries());
  }, []);

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(null), 4500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // Auto-sync any existing staff-directory email whose User account is still 'user' -> 'staff'
      await apiRequest("/api/users/sync-staff-roles", { method: "POST" }).catch(() => null);

      const [usersRes, rolesRes] = await Promise.all([
        apiRequest("/api/users"),
        apiRequest("/api/access-roles").catch(() => ({ documents: [] })),
      ]);

      const rawUsers: ManagedUser[] = Array.isArray(usersRes)
        ? usersRes
        : usersRes?.documents || usersRes?.users || [];

      const staffOnly = rawUsers.filter(isManagementOrStaffAccount);
      setUsers(staffOnly);

      const rawRoles: AccessRoleDoc[] = Array.isArray(rolesRes)
        ? rolesRes
        : rolesRes?.documents || [];
      setRoles(rawRoles);

      if (staffOnly.length > 0 && !selectedUserId) {
        const firstEditable = staffOnly.find((u) => !isFullAdmin(u)) || staffOnly[0];
        selectUserIntoDraft(firstEditable);
      } else if (selectedUserId) {
        const refreshed = staffOnly.find((u) => getUid(u) === selectedUserId);
        if (refreshed) selectUserIntoDraft(refreshed);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to load access control data");
    } finally {
      setLoading(false);
    }
  }, [selectedUserId]);

  const handleSyncStaffEmails = async () => {
    setSyncingStaff(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest("/api/users/sync-staff-roles", { method: "POST" });
      flashSuccess(
        res?.message ||
          `Scanned ${res?.scannedStaffEmails || 0} staff emails · Promoted ${res?.promotedCount || 0} user(s) to Staff.`
      );
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to sync staff emails");
    } finally {
      setSyncingStaff(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectUserIntoDraft = (u: ManagedUser) => {
    setSelectedUserId(getUid(u));
    setDraftPermissions(new Set(getEffectivePermissions(u)));
    setDraftAdminAccess(
      isFullAdmin(u) ||
        u.adminPanelAccess === true ||
        EXECUTIVE_ROLES.has(String(u.role || "").toLowerCase().trim())
    );
    setDraftCustomRoleId(u.customRoleId || "");
    setDraftCustomRoleName(u.customRoleName || "");
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const role = String(u.role || "").toLowerCase().trim();
      if (roleCategoryFilter === "executive" && !EXECUTIVE_ROLES.has(role)) return false;
      if (
        roleCategoryFilter === "support" &&
        !["support", "reception", "kitchen", "services"].includes(role)
      ) {
        return false;
      }
      if (
        roleCategoryFilter === "staff" &&
        !["staff", "seller", "vendor"].includes(role)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${u.displayName || ""} ${u.username || ""} ${u.email || ""} ${
          u.role || ""
        } ${u.supportType || ""} ${u.customRoleName || ""}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [users, roleCategoryFilter, searchQuery]);

  const selectedUser = useMemo(
    () => users.find((u) => getUid(u) === selectedUserId) || null,
    [users, selectedUserId]
  );

  // ─── User Permission Tick-Box Handlers ────────────────────────────────────

  const toggleUserPerm = (key: string) => {
    setDraftPermissions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    // Manual tweak clears linked preset role label unless re-selected
    setDraftCustomRoleId("");
    setDraftCustomRoleName("");
  };

  const toggleUserGroup = (perms: PermissionDefinition[]) => {
    const keys = perms.map((p) => p.key);
    const allChecked = keys.every((k) => draftPermissions.has(k));
    setDraftPermissions((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => (allChecked ? next.delete(k) : next.add(k)));
      return next;
    });
    setDraftCustomRoleId("");
    setDraftCustomRoleName("");
  };

  const applyCustomRoleToDraft = (roleId: string) => {
    if (!roleId) return;
    const found = roles.find((r) => getRoleId(r) === roleId);
    if (!found) return;
    setDraftPermissions(new Set(found.permissions || []));
    setDraftAdminAccess(Boolean(found.adminPanelAccess));
    setDraftCustomRoleId(roleId);
    setDraftCustomRoleName(found.name);
  };

  const handleSaveUserPermissions = async () => {
    if (!selectedUser) return;
    setSavingUser(true);
    setErrorMsg(null);
    try {
      const uid = getUid(selectedUser);
      const res = await apiRequest(`/api/users/${uid}/permissions`, {
        method: "PUT",
        body: JSON.stringify({
          permissions: Array.from(draftPermissions),
          adminPanelAccess: draftAdminAccess,
          customRoleId: draftCustomRoleId,
          customRoleName: draftCustomRoleName,
        }),
      });
      const updatedUser: ManagedUser = res?.user || {
        ...selectedUser,
        permissions: Array.from(draftPermissions),
        effectivePermissions: Array.from(draftPermissions),
        permissionsConfigured: true,
        adminPanelAccess: draftAdminAccess,
        customRoleId: draftCustomRoleId,
        customRoleName: draftCustomRoleName,
      };
      setUsers((prev) => prev.map((u) => (getUid(u) === uid ? { ...u, ...updatedUser } : u)));
      flashSuccess(
        `Saved ${draftPermissions.size} permissions for ${
          selectedUser.displayName || selectedUser.username
        }.`
      );
      // Refresh role counts in background
      apiRequest("/api/access-roles")
        .then((r) => setRoles(Array.isArray(r) ? r : r?.documents || []))
        .catch(() => {});
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save permissions");
    } finally {
      setSavingUser(false);
    }
  };

  const handleResetUserDefaults = async () => {
    if (!selectedUser) return;
    setSavingUser(true);
    setErrorMsg(null);
    try {
      const uid = getUid(selectedUser);
      const res = await apiRequest(`/api/users/${uid}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ resetToDefaults: true }),
      });
      const defaults = getDefaultPermissionsForUser(selectedUser);
      const updatedUser: ManagedUser = res?.user || {
        ...selectedUser,
        permissions: [],
        permissionsConfigured: false,
        effectivePermissions: defaults,
        customRoleId: "",
        customRoleName: "",
      };
      setUsers((prev) => prev.map((u) => (getUid(u) === uid ? { ...u, ...updatedUser } : u)));
      setDraftPermissions(new Set(defaults));
      setDraftCustomRoleId("");
      setDraftCustomRoleName("");
      flashSuccess(`Reset ${selectedUser.displayName || selectedUser.username} to role defaults.`);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to reset permissions");
    } finally {
      setSavingUser(false);
    }
  };

  // ─── Custom Role Create / Edit / Delete / Assign Handlers ─────────────────

  const openCreateRoleModal = () => {
    setEditingRoleId(null);
    setRoleName("");
    setRoleDesc("");
    setRoleAdminAccess(true);
    setRolePerms(new Set());
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (role: AccessRoleDoc) => {
    setEditingRoleId(getRoleId(role));
    setRoleName(role.name);
    setRoleDesc(role.description || "");
    setRoleAdminAccess(role.adminPanelAccess !== false);
    setRolePerms(new Set(role.permissions || []));
    setRoleModalOpen(true);
  };

  const toggleRoleModalPerm = (key: string) => {
    setRolePerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleRoleModalGroup = (perms: PermissionDefinition[]) => {
    const keys = perms.map((p) => p.key);
    const allChecked = keys.every((k) => rolePerms.has(k));
    setRolePerms((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => (allChecked ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) {
      setErrorMsg("Please enter a role name.");
      return;
    }
    setSavingRole(true);
    setErrorMsg(null);
    try {
      const payload = {
        name: roleName.trim(),
        description: roleDesc.trim(),
        permissions: Array.from(rolePerms),
        adminPanelAccess: roleAdminAccess,
        syncAssignedUsers: true,
      };
      if (editingRoleId) {
        await apiRequest(`/api/access-roles/${editingRoleId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        flashSuccess(`Updated role "${roleName.trim()}" and synced assigned staff.`);
      } else {
        await apiRequest("/api/access-roles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashSuccess(`Created new role "${roleName.trim()}".`);
      }
      setRoleModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save role");
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (role: AccessRoleDoc) => {
    if (!await uiConfirm(`Delete role "${role.name}"? Staff accounts will remain intact.`)) return;
    try {
      await apiRequest(`/api/access-roles/${getRoleId(role)}`, { method: "DELETE" });
      flashSuccess(`Deleted role "${role.name}".`);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to delete role");
    }
  };

  const openAssignStaffModal = (role: AccessRoleDoc) => {
    setAssignModalRole(role);
    setAssignSearch("");
    const rid = getRoleId(role);
    const currentlyAssigned = users
      .filter((u) => u.customRoleId === rid)
      .map((u) => getUid(u));
    setAssignedSelection(new Set(currentlyAssigned));
  };

  const toggleAssignUser = (uid: string) => {
    setAssignedSelection((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const handleSaveStaffAssignment = async () => {
    if (!assignModalRole) return;
    setSavingAssign(true);
    setErrorMsg(null);
    try {
      const rid = getRoleId(assignModalRole);
      await apiRequest(`/api/access-roles/${rid}/assign`, {
        method: "POST",
        body: JSON.stringify({ userIds: Array.from(assignedSelection) }),
      });
      flashSuccess(
        `Assigned ${assignedSelection.size} management/staff account(s) to "${assignModalRole.name}".`
      );
      setAssignModalRole(null);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to assign staff to role");
    } finally {
      setSavingAssign(false);
    }
  };

  const assignableStaff = useMemo(() => {
    return users
      .filter((u) => {
        if (!assignSearch.trim()) return true;
        const q = assignSearch.toLowerCase();
        return `${u.displayName || ""} ${u.username || ""} ${u.email || ""} ${
          u.role || ""
        } ${u.supportType || ""}`
          .toLowerCase()
          .includes(q);
      });
  }, [users, assignSearch]);

  return (
    <div className="ac-container">
      {/* Top Executive Header */}
      <div className="ac-header">
        <div className="ac-header-title">
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 13,
              background: "linear-gradient(135deg, #DC2626 0%, #991B1B 100%)",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: "0 8px 20px rgba(220, 38, 38, 0.25)",
            }}
          >
            <ShieldCheck size={22} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#0F172A" }}>
              Permission Access Control
            </h1>
            <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#64748B", lineHeight: 1.4 }}>
              Manage tick-box feature access for Management, General Manager & Staff only — ordinary customers are hidden.
            </p>
          </div>
        </div>

        <div className="ac-header-actions">
          <button
            onClick={handleSyncStaffEmails}
            disabled={syncingStaff}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid #BAE6FD",
              background: "#F0F9FF",
              color: "#0369A1",
              fontWeight: 700,
              fontSize: 13,
              cursor: syncingStaff ? "wait" : "pointer",
              opacity: syncingStaff ? 0.7 : 1,
            }}
          >
            <Users size={15} /> {syncingStaff ? "Syncing..." : "Sync Staff Emails"}
          </button>
          <button
            onClick={loadData}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid #E2E8F0",
              background: "#F8FAFC",
              color: "#334155",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            onClick={openCreateRoleModal}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 16px",
              borderRadius: 10,
              border: "none",
              background: "#DC2626",
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
              boxShadow: "0 4px 12px rgba(220, 38, 38, 0.25)",
            }}
          >
            <Plus size={16} /> Create Role
          </button>
        </div>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            color: "#991B1B",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: "#ECFDF5",
            border: "1px solid #A7F3D0",
            color: "#065F46",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {successMsg}
        </div>
      )}

      {/* Mode Switcher Tabs */}
      <div className="ac-tabs">
        <button
          onClick={() => setActiveTab("users")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "11px 18px",
            borderRadius: 12,
            border: activeTab === "users" ? "2px solid #0F172A" : "1px solid #E2E8F0",
            background: activeTab === "users" ? "#0F172A" : "#FFFFFF",
            color: activeTab === "users" ? "#FFFFFF" : "#334155",
            fontWeight: 700,
            fontSize: 13.5,
            cursor: "pointer",
          }}
        >
          <Users size={16} /> Management & Staff Access ({users.length})
        </button>
        <button
          onClick={() => setActiveTab("roles")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "11px 18px",
            borderRadius: 12,
            border: activeTab === "roles" ? "2px solid #0F172A" : "1px solid #E2E8F0",
            background: activeTab === "roles" ? "#0F172A" : "#FFFFFF",
            color: activeTab === "roles" ? "#FFFFFF" : "#334155",
            fontWeight: 700,
            fontSize: 13.5,
            cursor: "pointer",
          }}
        >
          <Layers size={16} /> Custom Roles & Assignments ({roles.length})
        </button>
      </div>

      {loading ? (
        <div
          style={{
            background: "#FFFFFF",
            borderRadius: 16,
            padding: 48,
            textAlign: "center",
            border: "1px solid #E5E7EB",
            color: "#64748B",
            fontWeight: 600,
          }}
        >
          Loading management & staff permissions...
        </div>
      ) : activeTab === "users" ? (
        /* ─── TAB 1: MANAGEMENT & STAFF TICK-BOX PERMISSION MATRIX ─── */
        <div className="ac-split-layout">
          {/* Left Column: Fixed/Sticky Filtered Management & Staff Directory */}
          <div className="ac-staff-sidebar">
            <div style={{ padding: 14, borderBottom: "1px solid #F1F5F9", flexShrink: 0 }}>
              <div style={{ position: "relative", marginBottom: 10 }}>
                <Search
                  size={15}
                  style={{
                    position: "absolute",
                    left: 11,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#94A3B8",
                  }}
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search manager, GM, staff..."
                  style={{
                    width: "100%",
                    padding: "9px 12px 9px 34px",
                    borderRadius: 10,
                    border: "1px solid #E2E8F0",
                    fontSize: 13,
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "executive", label: "GM / Director" },
                    { key: "support", label: "Support" },
                    { key: "staff", label: "Staff / Seller" },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.key}
                    onClick={() => setRoleCategoryFilter(pill.key)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: 999,
                      border: "none",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      background:
                        roleCategoryFilter === pill.key ? "#DC2626" : "#F1F5F9",
                      color: roleCategoryFilter === pill.key ? "#FFFFFF" : "#475569",
                    }}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ac-staff-list">
              {filteredUsers.length === 0 ? (
                <div style={{ padding: 28, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>
                  No management or staff accounts match your filter.
                </div>
              ) : (
                filteredUsers.map((u) => {
                  const uid = getUid(u);
                  const active = uid === selectedUserId;
                  const effCount = getEffectivePermissions(u).length;
                  const full = isFullAdmin(u);

                  return (
                    <div
                      key={uid}
                      onClick={() => selectUserIntoDraft(u)}
                      style={{
                        padding: "13px 16px",
                        borderBottom: "1px solid #F1F5F9",
                        cursor: "pointer",
                        background: active ? "#FEF2F2" : "#FFFFFF",
                        borderLeft: active ? "4px solid #DC2626" : "4px solid transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 14,
                            color: "#0F172A",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {u.displayName || u.username || "Unnamed Staff"}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: "#64748B",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {u.email}
                        </div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: full ? "#DBEAFE" : "#F1F5F9",
                              color: full ? "#1D4ED8" : "#334155",
                            }}
                          >
                            {getStaffProfileLabel(u)}
                          </span>
                          {u.customRoleName && (
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: "2px 8px",
                                borderRadius: 999,
                                background: "#FEF3C7",
                                color: "#92400E",
                              }}
                            >
                              {u.customRoleName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        style={{
                          textAlign: "right",
                          flexShrink: 0,
                          fontSize: 11,
                          fontWeight: 800,
                          color: full && !u.permissionsConfigured ? "#2563EB" : "#059669",
                        }}
                      >
                        {`${effCount}/${ALL_PERMISSION_KEYS.length}`}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Independently Scrollable Selected Staff Tick-Box Editor */}
          <div className="ac-editor-panel">
            {!selectedUser ? (
              <div style={{ padding: 48, textAlign: "center", color: "#94A3B8" }}>
                Select a management or staff member on the left to configure their tick-box access.
              </div>
            ) : (
              <div style={{ display: "grid", gap: 18 }}>
                {/* Selected User Header (Sticky inside scrollable panel) */}
                <div className="ac-editor-sticky-header">
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#0F172A" }}>
                        {selectedUser.displayName || selectedUser.username}
                      </h2>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          padding: "3px 10px",
                          borderRadius: 999,
                          background: "#FEF2F2",
                          color: "#B91C1C",
                        }}
                      >
                        {getStaffProfileLabel(selectedUser)}
                      </span>
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                      {selectedUser.email} •{" "}
                      <strong>
                        {draftPermissions.size} of {ALL_PERMISSION_KEYS.length}
                      </strong>{" "}
                      permissions enabled
                    </p>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        onClick={() => {
                          setDraftPermissions(new Set(ALL_PERMISSION_KEYS));
                          setDraftCustomRoleId("");
                          setDraftCustomRoleName("");
                        }}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 9,
                          border: "1px solid #E2E8F0",
                          background: "#F8FAFC",
                          color: "#334155",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Tick All
                      </button>
                      <button
                        onClick={handleResetUserDefaults}
                        disabled={savingUser}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "8px 12px",
                          borderRadius: 9,
                          border: "1px solid #E2E8F0",
                          background: "#FFFFFF",
                          color: "#475569",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <RotateCcw size={13} /> Reset Defaults
                      </button>
                      <button
                        onClick={handleSaveUserPermissions}
                        disabled={savingUser}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "8px 16px",
                          borderRadius: 9,
                          border: "none",
                          background: "#059669",
                          color: "#FFFFFF",
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Save size={14} /> {savingUser ? "Saving..." : "Save Permissions"}
                      </button>
                    </div>
                </div>

                <>
                    {/* Quick Apply Custom Role + Admin Panel Login Toggle */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: 12,
                        padding: 14,
                        borderRadius: 12,
                        background: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                      }}
                    >
                      <div>
                        <label
                          style={{
                            display: "block",
                            fontSize: 11.5,
                            fontWeight: 800,
                            color: "#475569",
                            textTransform: "uppercase",
                            marginBottom: 6,
                          }}
                        >
                          Quick Apply Custom Role
                        </label>
                        <select
                          value={draftCustomRoleId}
                          onChange={(e) => applyCustomRoleToDraft(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "8px 10px",
                            borderRadius: 8,
                            border: "1px solid #CBD5E1",
                            background: "#FFFFFF",
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          <option value="">— Custom / Manual Tick Boxes —</option>
                          {roles.map((r) => (
                            <option key={getRoleId(r)} value={getRoleId(r)}>
                              {r.name} ({r.permissions.length} permissions)
                            </option>
                          ))}
                        </select>
                      </div>

                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          cursor: "pointer",
                          padding: "8px 12px",
                          borderRadius: 10,
                          background: draftAdminAccess ? "#ECFDF5" : "#FFFFFF",
                          border: `1px solid ${draftAdminAccess ? "#6EE7B7" : "#E2E8F0"}`,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={draftAdminAccess}
                          onChange={(e) => setDraftAdminAccess(e.target.checked)}
                          style={{ width: 18, height: 18, accentColor: "#059669" }}
                        />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#0F172A" }}>
                            Allow Admin Dashboard Login
                          </div>
                          <div style={{ fontSize: 11, color: "#64748B" }}>
                            Enables sign-in to this 360 Admin portal with ticked sections
                          </div>
                        </div>
                      </label>
                    </div>

                    {/* Grouped Feature Permission Tick Boxes */}
                    <div style={{ display: "grid", gap: 16 }}>
                      {groupedPermissions.map(([groupName, perms]) => {
                        const allChecked = perms.every((p) => draftPermissions.has(p.key));
                        return (
                          <div
                            key={groupName}
                            style={{
                              border: "1px solid #E2E8F0",
                              borderRadius: 14,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                padding: "10px 16px",
                                background: "#F8FAFC",
                                borderBottom: "1px solid #E2E8F0",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: 800,
                                  color: "#0F172A",
                                  textTransform: "uppercase",
                                  letterSpacing: 0.4,
                                }}
                              >
                                {groupName}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleUserGroup(perms)}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                  border: "none",
                                  background: "transparent",
                                  color: "#DC2626",
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {allChecked ? <CheckSquare size={14} /> : <Square size={14} />}
                                {allChecked ? "Uncheck Group" : "Check Group"}
                              </button>
                            </div>

                            <div className="ac-perm-grid">
                              {perms.map((perm) => {
                                const checked = draftPermissions.has(perm.key);
                                return (
                                  <label
                                    key={perm.key}
                                    style={{
                                      display: "flex",
                                      alignItems: "flex-start",
                                      gap: 10,
                                      padding: "10px 12px",
                                      borderRadius: 10,
                                      cursor: "pointer",
                                      border: `1.5px solid ${checked ? "#DC2626" : "#E2E8F0"}`,
                                      background: checked ? "#FEF2F2" : "#FFFFFF",
                                      transition: "all 0.12s ease",
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleUserPerm(perm.key)}
                                      style={{
                                        width: 17,
                                        height: 17,
                                        marginTop: 2,
                                        accentColor: "#DC2626",
                                        flexShrink: 0,
                                      }}
                                    />
                                    <div>
                                      <div
                                        style={{
                                          fontSize: 13,
                                          fontWeight: 700,
                                          color: "#0F172A",
                                        }}
                                      >
                                        {perm.label}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 11.5,
                                          color: "#64748B",
                                          marginTop: 2,
                                          lineHeight: 1.35,
                                        }}
                                      >
                                        {perm.description}
                                      </div>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ─── TAB 2: CUSTOM ROLES & STAFF ASSIGNMENT ─── */
        <div style={{ display: "grid", gap: 16 }}>
          {roles.length === 0 ? (
            <div
              style={{
                background: "#FFFFFF",
                borderRadius: 16,
                padding: 48,
                textAlign: "center",
                border: "1px dashed #CBD5E1",
              }}
            >
              <Layers size={38} style={{ color: "#94A3B8", marginBottom: 10 }} />
              <h3 style={{ margin: "0 0 6px", fontSize: 17, fontWeight: 800, color: "#0F172A" }}>
                No Custom Roles Created Yet
              </h3>
              <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#64748B" }}>
                Create reusable roles (e.g., General Manager, Front Desk Supervisor, Night Reception), tick the exact features they can access, and assign staff in one click.
              </p>
              <button
                onClick={openCreateRoleModal}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "#DC2626",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Plus size={16} /> Create First Role
              </button>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                gap: 16,
              }}
            >
              {roles.map((role) => (
                <div
                  key={getRoleId(role)}
                  style={{
                    background: "#FFFFFF",
                    borderRadius: 16,
                    border: "1px solid #E5E7EB",
                    padding: 20,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 14,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 10,
                      }}
                    >
                      <div>
                        <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: "#0F172A" }}>
                          {role.name}
                        </h3>
                        {role.description && (
                          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                            {role.description}
                          </p>
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "3px 9px",
                          borderRadius: 999,
                          background: "#ECFDF5",
                          color: "#059669",
                          flexShrink: 0,
                        }}
                      >
                        {role.permissions.length} perms
                      </span>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                      {role.permissions.slice(0, 6).map((pk) => {
                        const def = PERMISSION_CATALOG.find((p) => p.key === pk);
                        return (
                          <span
                            key={pk}
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "3px 8px",
                              borderRadius: 6,
                              background: "#F1F5F9",
                              color: "#334155",
                            }}
                          >
                            {def?.label || pk}
                          </span>
                        );
                      })}
                      {role.permissions.length > 6 && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 8px",
                            borderRadius: 6,
                            background: "#FEF2F2",
                            color: "#DC2626",
                          }}
                        >
                          +{role.permissions.length - 6} more
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTop: "1px solid #F1F5F9",
                        fontSize: 12,
                        color: "#475569",
                        fontWeight: 600,
                      }}
                    >
                      Assigned Management / Staff:{" "}
                      <strong style={{ color: "#0F172A" }}>{role.assignedCount || 0}</strong>
                      {role.assignedUsers && role.assignedUsers.length > 0 && (
                        <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 4 }}>
                          {role.assignedUsers
                            .slice(0, 4)
                            .map((u) => u.displayName || u.username)
                            .join(", ")}
                          {role.assignedUsers.length > 4
                            ? ` +${role.assignedUsers.length - 4} more`
                            : ""}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      onClick={() => openAssignStaffModal(role)}
                      style={{
                        flex: 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: "none",
                        background: "#0F172A",
                        color: "#FFFFFF",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <UserPlus size={14} /> Assign Staff
                    </button>
                    <button
                      onClick={() => openEditRoleModal(role)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: "1px solid #E2E8F0",
                        background: "#F8FAFC",
                        color: "#334155",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Edit3 size={14} /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteRole(role)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "9px 11px",
                        borderRadius: 10,
                        border: "1px solid #FECACA",
                        background: "#FEF2F2",
                        color: "#DC2626",
                        cursor: "pointer",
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
      )}

      {/* ─── MODAL: CREATE / EDIT CUSTOM ROLE WITH TICK BOXES ─── */}
      {roleModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <form
            onSubmit={handleSaveRole}
            style={{
              background: "#FFFFFF",
              borderRadius: 18,
              width: "100%",
              maxWidth: 780,
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
            }}
          >
            <div
              style={{
                padding: "18px 22px",
                borderBottom: "1px solid #E2E8F0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#0F172A" }}>
                {editingRoleId ? "Edit Role & Permissions" : "Create New Access Role"}
              </h2>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                style={{
                  border: "none",
                  background: "#F1F5F9",
                  borderRadius: 999,
                  width: 34,
                  height: 34,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: 22, overflowY: "auto", display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
                    Role Name *
                  </label>
                  <input
                    required
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="e.g. General Manager, Front Desk Lead"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid #CBD5E1",
                      fontSize: 13.5,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
                    Short Description
                  </label>
                  <input
                    value={roleDesc}
                    onChange={(e) => setRoleDesc(e.target.value)}
                    placeholder="e.g. Manages rooms, staff & daily reports"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid #CBD5E1",
                      fontSize: 13.5,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={roleAdminAccess}
                  onChange={(e) => setRoleAdminAccess(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: "#059669" }}
                />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#0F172A" }}>
                  Allow Admin Dashboard Login for Staff Assigned to This Role
                </span>
              </label>

              <div style={{ display: "grid", gap: 12 }}>
                {groupedPermissions.map(([groupName, perms]) => {
                  const allChecked = perms.every((p) => rolePerms.has(p.key));
                  return (
                    <div
                      key={groupName}
                      style={{ border: "1px solid #E2E8F0", borderRadius: 12, overflow: "hidden" }}
                    >
                      <div
                        style={{
                          padding: "8px 14px",
                          background: "#F8FAFC",
                          borderBottom: "1px solid #E2E8F0",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: 800, color: "#0F172A" }}>
                          {groupName}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRoleModalGroup(perms)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "#DC2626",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {allChecked ? "Uncheck All" : "Check All"}
                        </button>
                      </div>
                      <div
                        style={{
                          padding: 10,
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                          gap: 8,
                        }}
                      >
                        {perms.map((perm) => {
                          const checked = rolePerms.has(perm.key);
                          return (
                            <label
                              key={perm.key}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                padding: "8px 10px",
                                borderRadius: 8,
                                cursor: "pointer",
                                border: `1px solid ${checked ? "#DC2626" : "#E2E8F0"}`,
                                background: checked ? "#FEF2F2" : "#FFFFFF",
                                fontSize: 12.5,
                                fontWeight: 600,
                                color: "#0F172A",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRoleModalPerm(perm.key)}
                                style={{ width: 16, height: 16, accentColor: "#DC2626" }}
                              />
                              <span>{perm.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                padding: "14px 22px",
                borderTop: "1px solid #E2E8F0",
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                style={{
                  padding: "10px 16px",
                  borderRadius: 10,
                  border: "1px solid #E2E8F0",
                  background: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRole}
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "#DC2626",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                {savingRole
                  ? "Saving..."
                  : editingRoleId
                  ? `Update Role (${rolePerms.size} perms)`
                  : `Create Role (${rolePerms.size} perms)`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: ASSIGN MANAGEMENT / STAFF TO ROLE (TICK BOXES) ─── */}
      {assignModalRole && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 18,
              width: "100%",
              maxWidth: 560,
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
            }}
          >
            <div
              style={{
                padding: "18px 22px",
                borderBottom: "1px solid #E2E8F0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#0F172A" }}>
                  Assign Staff to &ldquo;{assignModalRole.name}&rdquo;
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>
                  Tick management or staff accounts below (ordinary customers are excluded).
                </p>
              </div>
              <button
                onClick={() => setAssignModalRole(null)}
                style={{
                  border: "none",
                  background: "#F1F5F9",
                  borderRadius: 999,
                  width: 34,
                  height: 34,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: "12px 20px", borderBottom: "1px solid #F1F5F9" }}>
              <input
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                placeholder="Search management or staff..."
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: 10,
                  border: "1px solid #CBD5E1",
                  fontSize: 13,
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div style={{ padding: 14, overflowY: "auto", display: "grid", gap: 8 }}>
              {assignableStaff.map((u) => {
                const uid = getUid(u);
                const checked = assignedSelection.has(uid);
                return (
                  <label
                    key={uid}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "10px 12px",
                      borderRadius: 10,
                      cursor: "pointer",
                      border: `1.5px solid ${checked ? "#059669" : "#E2E8F0"}`,
                      background: checked ? "#ECFDF5" : "#FFFFFF",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAssignUser(uid)}
                        style={{ width: 17, height: 17, accentColor: "#059669" }}
                      />
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: "#0F172A" }}>
                          {u.displayName || u.username}
                        </div>
                        <div style={{ fontSize: 11.5, color: "#64748B" }}>{u.email}</div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "3px 9px",
                        borderRadius: 999,
                        background: "#F1F5F9",
                        color: "#334155",
                      }}
                    >
                      {getStaffProfileLabel(u)}
                    </span>
                  </label>
                );
              })}
            </div>

            <div
              style={{
                padding: "14px 20px",
                borderTop: "1px solid #E2E8F0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: 12.5, fontWeight: 700, color: "#475569" }}>
                {assignedSelection.size} selected
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => setAssignModalRole(null)}
                  style={{
                    padding: "9px 15px",
                    borderRadius: 10,
                    border: "1px solid #E2E8F0",
                    background: "#FFFFFF",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveStaffAssignment}
                  disabled={savingAssign}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: "#059669",
                    color: "#FFFFFF",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  <Check size={15} /> {savingAssign ? "Saving..." : "Save Assignment"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .ac-container {
          display: grid;
          gap: 18px;
          max-width: 1440px;
          margin: 0 auto;
          min-width: 0;
        }

        .ac-header {
          background: #ffffff;
          border-radius: 18px;
          padding: 20px 24px;
          border: 1px solid #e5e7eb;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
        }

        .ac-header-title {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          flex: 1 1 280px;
        }

        .ac-header-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .ac-tabs {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .ac-split-layout {
          display: grid;
          grid-template-columns: 340px minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }

        .ac-staff-sidebar {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e5e7eb;
          overflow: hidden;
          position: sticky;
          top: 16px;
          height: calc(100vh - 150px);
          min-height: 460px;
          display: flex;
          flex-direction: column;
        }

        .ac-staff-list {
          flex: 1;
          overflow-y: auto;
          overscroll-behavior: contain;
        }

        .ac-editor-panel {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e5e7eb;
          padding: 0 22px 22px;
          max-height: calc(100vh - 150px);
          overflow-y: auto;
          overscroll-behavior: contain;
          min-width: 0;
        }

        .ac-editor-sticky-header {
          position: sticky;
          top: 0;
          z-index: 10;
          background: #ffffff;
          padding: 20px 0 16px;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          border-bottom: 1px solid #f1f5f9;
        }

        .ac-perm-grid {
          padding: 12px;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 10px;
        }

        @media (max-width: 1180px) {
          .ac-split-layout {
            grid-template-columns: 290px minmax(0, 1fr);
            gap: 16px;
          }
        }

        @media (max-width: 1023px) {
          .ac-header {
            padding: 16px;
            border-radius: 14px;
          }

          .ac-header-actions {
            width: 100%;
          }

          .ac-header-actions > button {
            flex: 1 1 auto;
            justify-content: center;
          }

          .ac-tabs {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
          }

          .ac-tabs > button {
            justify-content: center;
            padding: 10px 12px !important;
            font-size: 12.5px !important;
          }

          .ac-split-layout {
            grid-template-columns: 1fr;
            gap: 16px;
          }

          .ac-staff-sidebar {
            position: static;
            height: auto;
            min-height: 0;
            max-height: 320px;
          }

          .ac-staff-list {
            max-height: 210px;
          }

          .ac-editor-panel {
            max-height: none;
            overflow-y: visible;
            padding: 0 16px 18px;
          }

          .ac-editor-sticky-header {
            position: static;
            padding: 16px 0 14px;
          }

          .ac-perm-grid {
            grid-template-columns: 1fr;
            padding: 10px;
          }
        }

        @media (max-width: 520px) {
          .ac-tabs {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
