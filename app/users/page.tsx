"use client";

import { ID, Query, type Models } from "../../lib/appwrite";
import { useEffect, useMemo, useState } from "react";
import { getClients } from "../../lib/appwrite";
import { apiRequest } from "../../lib/api";
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_CATALOG,
  getDefaultPermissionsForUser,
  getEffectivePermissions,
  getStaffProfileLabel,
  isFullAdmin,
} from "../../lib/permissions";
import LoaderButton from "../../components/LoaderButton";
import {
  Search,
  X,
  User as UserIcon,
  Mail,
  Phone,
  Shield,
  MapPin,
  RefreshCw,
  Filter,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Edit,
  KeyRound,
  RotateCcw,
  Lock,
} from "lucide-react";

type User = {
  $id: string;
  username: string;
  displayName: string;
  email: string;
  phone?: string;
  role: string;
  supportType?: "reception" | "services" | "kitchen";
  branchAssignedId?: string;
  preferredBranchId?: string;
  location?: string;
  permissions?: string[];
  permissionsConfigured?: boolean;
  effectivePermissions?: string[];
  defaultPermissions?: string[];
  adminPanelAccess?: boolean;
};

const COLLECTION = "users";

const inputStyle: React.CSSProperties = {
  padding: "12px",
  borderRadius: 8,
  border: "1px solid #e5e5e5",
  fontSize: 14,
  outline: "none",
};

const buttonStyle: React.CSSProperties = {
  padding: "10px 18px",
  borderRadius: 10,
  border: "none",
  background: "#ff7f50",
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: 13,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const secondaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  background: "#6B7280",
};

const smallButtonStyle: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 8,
  border: "none",
  background: "#f3f4f6",
  color: "#1E1E1E",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState<Partial<User>>({});
  const [createForm, setCreateForm] = useState<
    Partial<User & { password: string }>
  >({
    role: "user",
    username: "",
    displayName: "",
    email: "",
    phone: "",
    password: "",
    location: "",
  });
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("all");
  const [selectedLocation, setSelectedLocation] = useState<string>("all");

  // Access Control Modal state
  const [accessModalUser, setAccessModalUser] = useState<User | null>(null);
  const [draftPermissions, setDraftPermissions] = useState<Set<string>>(new Set());
  const [draftAdminPanelAccess, setDraftAdminPanelAccess] = useState<boolean>(false);
  const [savingPermissions, setSavingPermissions] = useState(false);

  const clientBundle = useMemo(() => {
    try {
      return getClients();
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest("/api/users");
      const list = Array.isArray(res?.documents) ? res.documents : Array.isArray(res) ? res : [];
      const normalized: User[] = list.map((u: any) => ({
        ...u,
        $id: u.$id || u._id,
      }));
      setUsers(normalized);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const openAccessModal = (targetUser: User) => {
    const effective = getEffectivePermissions(targetUser);
    setAccessModalUser(targetUser);
    setDraftPermissions(new Set(effective));
    setDraftAdminPanelAccess(Boolean(targetUser.adminPanelAccess) || isFullAdmin(targetUser));
  };

  const togglePermissionKey = (key: string) => {
    setDraftPermissions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSaveAccessPermissions = async (resetToDefaults = false) => {
    if (!accessModalUser) return;
    setSavingPermissions(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/users/${accessModalUser.$id}/permissions`, {
        method: "PUT",
        body: JSON.stringify(
          resetToDefaults
            ? { resetToDefaults: true, adminPanelAccess: draftAdminPanelAccess }
            : {
                permissions: Array.from(draftPermissions),
                adminPanelAccess: draftAdminPanelAccess,
              }
        ),
      });
      await fetchUsers();
      setAccessModalUser(null);
      setSuccess(
        res?.message ||
          `Updated access permissions for ${accessModalUser.displayName}!`
      );
      setTimeout(() => setSuccess(null), 4500);
    } catch (e: any) {
      setError(e.message || "Failed to save access permissions");
    } finally {
      setSavingPermissions(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setForm({
      displayName: user.displayName,
      phone: user.phone || "",
      role: user.role,
      supportType: user.supportType,
      location: user.location,
    });
  };

  const handleSave = async () => {
    if (!clientBundle || !editingUser) return;
    setSavingUser(true);
    setError(null);
    try {
      await clientBundle.databases.updateDocument(
        clientBundle.databaseId,
        COLLECTION,
        editingUser.$id,
        {
          displayName: form.displayName,
          phone: form.phone?.trim() || "",
          role: form.role,
          supportType: form.supportType || undefined,
          location: form.location || undefined,
        },
      );
      setEditingUser(null);
      setForm({});
      await fetchUsers();
      setSuccess("User updated successfully!");
      setTimeout(() => setSuccess(null), 4000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSavingUser(false);
    }
  };

  const handleCreate = async () => {
    if (
      !createForm.username ||
      !createForm.displayName ||
      !createForm.email ||
      !createForm.password
    ) {
      setError("Username, Display Name, Email, and Password are required");
      return;
    }
    if (createForm.role === "support" && !createForm.supportType) {
      setError("Support Type is required for support users");
      return;
    }
    if ((createForm.password?.length || 0) < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }
    setCreatingUser(true);
    setError(null);
    try {
      const response = await fetch("/api/users/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: createForm.username,
          displayName: createForm.displayName,
          email: createForm.email,
          phone: createForm.phone?.trim() || "",
          password: createForm.password,
          role: createForm.role || "user",
          supportType:
            createForm.role === "support" ? createForm.supportType : undefined,
          location: createForm.location,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create user");
      }

      setSuccess(
        `User "${createForm.displayName}" created successfully! They can now log in with email: ${createForm.email}`,
      );
      setCreateForm({
        role: "user",
        username: "",
        displayName: "",
        email: "",
        phone: "",
        password: "",
        location: "",
      });
      setShowCreateForm(false);
      await fetchUsers();
      setTimeout(() => setSuccess(null), 5000);
    } catch (e: any) {
      setError(e.message || "Failed to create user");
    } finally {
      setCreatingUser(false);
    }
  };

  const getRoleColor = (role: string) => {
    switch (role?.toLowerCase()) {
      case "admin":
      case "super_admin":
        return "#3B82F6";
      case "support":
        return "#10B981";
      case "manager":
      case "management":
        return "#8B5CF6";
      case "seller":
        return "#EA580C";
      default:
        return "#6B7280";
    }
  };

  // Extract unique locations for location filter
  const uniqueLocations = useMemo(() => {
    const locs = new Set<string>();
    users.forEach((u) => {
      if (u.location && u.location.trim()) {
        locs.add(u.location.trim());
      }
    });
    return Array.from(locs).sort();
  }, [users]);

  // Role count metrics (including explicit staff departments: Reception, Kitchen, Services, Managers)
  const roleCounts = useMemo(() => {
    const counts = {
      all: users.length,
      user: 0,
      support: 0,
      reception: 0,
      kitchen: 0,
      services: 0,
      admin: 0,
      manager: 0,
      seller: 0,
    };
    users.forEach((u) => {
      const r = (u.role || "user").toLowerCase();
      const st = (u.supportType || "").toLowerCase();
      if (r === "admin" || r === "super_admin") counts.admin++;
      else if (r === "support") {
        counts.support++;
        if (st === "reception") counts.reception++;
        else if (st === "kitchen") counts.kitchen++;
        else if (st === "services") counts.services++;
      } else if (r === "manager" || r === "management" || r === "director" || r === "general_manager") {
        counts.manager++;
      } else if (r === "seller" || r === "vendor") {
        counts.seller++;
      } else {
        counts.user++;
      }
    });
    return counts;
  }, [users]);

  // ─── Filtered Users via Search & Chips ───────────────────────────────────────
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Role filter
      if (selectedRole !== "all") {
        const r = (u.role || "user").toLowerCase();
        const st = (u.supportType || "").toLowerCase();
        if (selectedRole === "admin" && r !== "admin" && r !== "super_admin") return false;
        if (selectedRole === "support" && r !== "support") return false;
        if (selectedRole === "reception" && !(r === "support" && st === "reception")) return false;
        if (selectedRole === "kitchen" && !(r === "support" && st === "kitchen")) return false;
        if (selectedRole === "services" && !(r === "support" && st === "services")) return false;
        if (
          selectedRole === "manager" &&
          !["manager", "management", "director", "general_manager"].includes(r)
        ) {
          return false;
        }
        if (selectedRole === "seller" && r !== "seller" && r !== "vendor") return false;
        if (
          selectedRole === "user" &&
          ["admin", "super_admin", "support", "manager", "management", "director", "general_manager", "seller", "vendor"].includes(r)
        ) {
          return false;
        }
      }

      // Location filter
      if (selectedLocation !== "all") {
        if (!u.location || u.location.toLowerCase() !== selectedLocation.toLowerCase()) {
          return false;
        }
      }

      // Keyword Search (name, email, username, phone, id, role, supportType, location, or related keywords)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (u.displayName || "").toLowerCase().includes(q);
        const matchEmail = (u.email || "").toLowerCase().includes(q);
        const matchPhone = (u.phone || "").toLowerCase().includes(q);
        const matchUser = (u.username || "").toLowerCase().includes(q);
        const matchId = (u.$id || "").toLowerCase().includes(q);
        const matchRole = (u.role || "").toLowerCase().includes(q);
        const matchSupport = (u.supportType || "").toLowerCase().includes(q);
        const matchLocation = (u.location || "").toLowerCase().includes(q);
        return matchName || matchEmail || matchPhone || matchUser || matchId || matchRole || matchSupport || matchLocation;
      }

      return true;
    });
  }, [users, searchQuery, selectedRole, selectedLocation]);

  const hasActiveFilters = searchQuery.trim().length > 0 || selectedRole !== "all" || selectedLocation !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedRole("all");
    setSelectedLocation("all");
  };

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {/* ── Top Header & Actions ── */}
      <div
        style={{
          background: "#fff",
          padding: 20,
          borderRadius: 14,
          boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800 }}>Users Management</h2>
            <p style={{ margin: 0, color: "#64748B", fontSize: 13 }}>
              Total Registered: <strong>{users.length} Users</strong> · Search and manage system accounts
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button
              onClick={fetchUsers}
              style={{ ...smallButtonStyle, padding: "9px 14px", background: "#F1F5F9" }}
              title="Refresh list"
            >
              <RefreshCw size={13} /> Refresh
            </button>
            <button
              onClick={() => {
                setShowCreateForm(!showCreateForm);
                setEditingUser(null);
                setForm({});
              }}
              style={buttonStyle}
            >
              {showCreateForm ? "Cancel" : "+ Create User"}
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              color: "#991B1B",
              padding: "10px 14px",
              background: "#FEE2E2",
              border: "1px solid #FECACA",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 12,
            }}
          >
            <AlertCircle size={16} /> {error}
          </div>
        )}
        {success && (
          <div
            style={{
              color: "#065F46",
              padding: "10px 14px",
              background: "#D1FAE5",
              border: "1px solid #A7F3D0",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 12,
            }}
          >
            <CheckCircle2 size={16} /> {success}
          </div>
        )}

        {/* ── Create User Form ── */}
        {showCreateForm && (
          <div
            style={{
              display: "grid",
              gap: 12,
              marginTop: 16,
              padding: 18,
              background: "#F8FAFC",
              border: "1px solid #E2E8F0",
              borderRadius: 12,
            }}
          >
            <h3 style={{ margin: 0, fontSize: 16 }}>Create New User Account</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <input
                placeholder="Username (required)"
                value={createForm.username || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, username: e.target.value }))
                }
                style={inputStyle}
              />
              <input
                placeholder="Display Name (required)"
                value={createForm.displayName || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, displayName: e.target.value }))
                }
                style={inputStyle}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <input
                type="email"
                placeholder="Email Address (required)"
                value={createForm.email || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, email: e.target.value }))
                }
                style={inputStyle}
              />
              <input
                type="tel"
                placeholder="Phone / WhatsApp Number (e.g. 0803...)"
                value={createForm.phone || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, phone: e.target.value }))
                }
                style={inputStyle}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <input
                type="password"
                placeholder="Password (min 8 characters)"
                value={createForm.password || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, password: e.target.value }))
                }
                style={inputStyle}
              />
              <input
                placeholder="Location / Branch (e.g. Keffi, Abuja)"
                value={createForm.location || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, location: e.target.value }))
                }
                style={inputStyle}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <select
                value={createForm.role || "user"}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, role: e.target.value }))
                }
                style={inputStyle}
              >
                <option value="user">User (Customer)</option>
                <option value="support">Support</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            {createForm.role === "support" && (
              <select
                value={createForm.supportType || ""}
                onChange={(e) =>
                  setCreateForm((f) => ({
                    ...f,
                    supportType: e.target.value as any,
                  }))
                }
                style={inputStyle}
              >
                <option value="">Select Support Department *</option>
                <option value="reception">Reception (Rooms & Orders)</option>
                <option value="kitchen">Kitchen (Food & Minimart)</option>
                <option value="services">Services Support</option>
              </select>
            )}
            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <LoaderButton onClick={handleCreate} loading={creatingUser} variant="primary">
                {creatingUser ? "Creating User..." : "Register User"}
              </LoaderButton>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                style={secondaryButtonStyle}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── Edit User Form ── */}
        {editingUser && (
          <div
            style={{
              display: "grid",
              gap: 12,
              marginTop: 16,
              padding: 18,
              background: "#EFF6FF",
              border: "1px solid #BFDBFE",
              borderRadius: 12,
            }}
          >
            <h3 style={{ margin: 0, fontSize: 16, color: "#1E3A8A" }}>
              Edit User: {editingUser.displayName} (@{editingUser.username})
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <input
                placeholder="Display Name"
                value={form.displayName || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, displayName: e.target.value }))
                }
                style={inputStyle}
              />
              <select
                value={form.role || editingUser.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value }))
                }
                style={inputStyle}
              >
                <option value="user">User</option>
                <option value="support">Support</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
                <option value="seller">Seller</option>
              </select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <input
                type="tel"
                placeholder="Phone / WhatsApp Number (for Admin Bot & Contact)"
                value={form.phone || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
                style={inputStyle}
              />
              <input
                placeholder="Location / Branch"
                value={form.location || ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, location: e.target.value }))
                }
                style={inputStyle}
              />
            </div>
            {(form.role === "support" || editingUser.role === "support") && (
              <div>
                <select
                  value={form.supportType || ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      supportType: e.target.value as any,
                    }))
                  }
                  style={{ ...inputStyle, width: "100%" }}
                >
                  <option value="">Select Support Type</option>
                  <option value="reception">Reception (Rooms & Food)</option>
                  <option value="kitchen">Kitchen (Food & Mini Mart)</option>
                  <option value="services">Services</option>
                </select>
              </div>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <LoaderButton onClick={handleSave} loading={savingUser} variant="primary">
                {savingUser ? "Saving Changes..." : "Save Changes"}
              </LoaderButton>
              <button
                onClick={() => {
                  setEditingUser(null);
                  setForm({});
                }}
                style={secondaryButtonStyle}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Search & Filter Panel ── */}
      <div
        style={{
          background: "#fff",
          padding: 16,
          borderRadius: 14,
          boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
          display: "grid",
          gap: 14,
        }}
      >
        {/* Search input bar */}
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div
            style={{
              flex: 1,
              minWidth: 260,
              position: "relative",
              display: "flex",
              alignItems: "center",
            }}
          >
            <Search
              size={17}
              color="#94A3B8"
              style={{ position: "absolute", left: 14, pointerEvents: "none" }}
            />
            <input
              type="text"
              placeholder="Search user by name, email, username, location, role, or ID keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: "100%",
                padding: "11px 36px 11px 40px",
                borderRadius: 10,
                border: "1.5px solid #CBD5E1",
                fontSize: 13.5,
                outline: "none",
                background: "#F8FAFC",
                boxSizing: "border-box",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                style={{
                  position: "absolute",
                  right: 12,
                  background: "none",
                  border: "none",
                  color: "#94A3B8",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Location filter dropdown if locations exist */}
          {uniqueLocations.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <MapPin size={14} color="#64748B" />
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                style={{
                  padding: "9px 12px",
                  borderRadius: 8,
                  border: "1px solid #CBD5E1",
                  fontSize: 12.5,
                  fontWeight: 600,
                  background: "#fff",
                  color: "#334155",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option value="all">All Locations</option>
                {uniqueLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              style={{
                ...smallButtonStyle,
                background: "#FEE2E2",
                color: "#DC2626",
                padding: "9px 14px",
              }}
            >
              <X size={13} /> Reset Filter
            </button>
          )}
        </div>

        {/* Role Filter Chips */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#64748B", display: "flex", alignItems: "center", gap: 4 }}>
            <Filter size={12} /> Filter:
          </span>
          {[
            { id: "all", label: "All Users", count: roleCounts.all },
            { id: "manager", label: "Managers", count: roleCounts.manager },
            { id: "reception", label: "Reception", count: roleCounts.reception },
            { id: "kitchen", label: "Kitchen", count: roleCounts.kitchen },
            { id: "services", label: "Services", count: roleCounts.services },
            { id: "seller", label: "Sellers", count: roleCounts.seller },
            { id: "admin", label: "Admins", count: roleCounts.admin },
            { id: "user", label: "Customers", count: roleCounts.user },
          ].map((pill) => {
            const isActive = selectedRole === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setSelectedRole(pill.id)}
                style={{
                  border: "none",
                  padding: "5px 12px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s",
                  background: isActive ? "#0F172A" : "#F1F5F9",
                  color: isActive ? "#fff" : "#475569",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>{pill.label}</span>
                <span
                  style={{
                    fontSize: 10.5,
                    padding: "1px 6px",
                    borderRadius: 999,
                    background: isActive ? "rgba(255,255,255,0.25)" : "#E2E8F0",
                    color: isActive ? "#fff" : "#64748B",
                  }}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}

          <div style={{ marginLeft: "auto", fontSize: 12, color: "#64748B", fontWeight: 600 }}>
            Showing <strong>{filteredUsers.length}</strong> of {users.length} users
          </div>
        </div>
      </div>

      {/* ── Users Directory List ── */}
      <div
        style={{
          background: "#fff",
          padding: 20,
          borderRadius: 14,
          boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
            User Accounts ({filteredUsers.length})
          </h3>
          {hasActiveFilters && (
            <span style={{ fontSize: 12, color: "#2563EB", fontWeight: 600 }}>
              Filtered results
            </span>
          )}
        </div>

        {loading && (
          <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>
            Loading users...
          </div>
        )}

        {!loading && filteredUsers.length === 0 && (
          <div style={{ textAlign: "center", padding: 48, color: "#94A3B8" }}>
            <UserIcon size={38} color="#CBD5E1" style={{ margin: "0 auto 12px" }} />
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#475569" }}>
              No users matching your search
            </p>
            <p style={{ margin: "6px 0 16px", fontSize: 13, color: "#94A3B8" }}>
              {searchQuery ? `No results found for "${searchQuery}".` : "No users in this role category."}
            </p>
            {hasActiveFilters && (
              <button onClick={clearFilters} style={{ ...buttonStyle, padding: "8px 16px", margin: "0 auto" }}>
                Clear Search Filter
              </button>
            )}
          </div>
        )}

        <div style={{ display: "grid", gap: 10 }}>
          {filteredUsers.map((user) => {
            const roleColor = getRoleColor(user.role);
            return (
              <div
                key={user.$id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  padding: "12px 16px",
                  borderRadius: 12,
                  border: "1px solid #E2E8F0",
                  background: "#FAFBFD",
                  transition: "background 0.15s",
                }}
              >
                {/* Left: Avatar & Info */}
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: roleColor + "18",
                      border: `2px solid ${roleColor}`,
                      color: roleColor,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 16,
                      flexShrink: 0,
                    }}
                  >
                    {(user.displayName || user.username || "U").slice(0, 2).toUpperCase()}
                  </div>

                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 14, color: "#0F172A" }}>{user.displayName}</strong>
                      <span
                        style={{
                          background: roleColor + "20",
                          color: roleColor,
                          padding: "2px 8px",
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          textTransform: "capitalize",
                        }}
                      >
                        {user.role}
                      </span>
                      {user.supportType && (
                        <span
                          style={{
                            background: "#DCFCE7",
                            color: "#15803D",
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: "capitalize",
                          }}
                        >
                          {user.supportType}
                        </span>
                      )}
                      {user.location && (
                        <span
                          style={{
                            background: "#F1F5F9",
                            color: "#475569",
                            padding: "2px 7px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                          }}
                        >
                          <MapPin size={10} color="#64748B" /> {user.location}
                        </span>
                      )}
                      {isFullAdmin(user) ? (
                        <span
                          style={{
                            background: "#DBEAFE",
                            color: "#1E40AF",
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 800,
                          }}
                        >
                          Full Admin Access
                        </span>
                      ) : (user.role || "user").toLowerCase() !== "user" || user.permissionsConfigured ? (
                        <span
                          style={{
                            background: user.permissionsConfigured ? "#FFF7ED" : "#F1F5F9",
                            color: user.permissionsConfigured ? "#C2410C" : "#475569",
                            border: user.permissionsConfigured
                              ? "1px solid #FDBA74"
                              : "1px solid #E2E8F0",
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 700,
                          }}
                        >
                          {user.permissionsConfigured ? "Custom Access" : "Default Access"} (
                          {getEffectivePermissions(user).length}/{ALL_PERMISSION_KEYS.length})
                        </span>
                      ) : null}
                      {user.adminPanelAccess && !isFullAdmin(user) && (
                        <span
                          style={{
                            background: "#ECFDF5",
                            color: "#047857",
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 700,
                          }}
                        >
                          Admin Panel ✓
                        </span>
                      )}
                    </div>

                    <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 3, flexWrap: "wrap" }}>
                      <span style={{ color: "#64748B", fontSize: 12 }}>@{user.username}</span>
                      <span style={{ color: "#94A3B8", fontSize: 12, display: "inline-flex", alignItems: "center", gap: 3 }}>
                        <Mail size={11} /> {user.email}
                      </span>
                      {user.phone ? (
                        <a
                          href={`tel:${user.phone}`}
                          style={{
                            color: "#0284C7",
                            fontSize: 12,
                            fontWeight: 600,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                          }}
                        >
                          <Phone size={11} /> {user.phone}
                        </a>
                      ) : (
                        <span style={{ color: "#CBD5E1", fontSize: 11.5, fontStyle: "italic", display: "inline-flex", alignItems: "center", gap: 3 }}>
                          <Phone size={10} /> No phone
                        </span>
                      )}
                      <span style={{ color: "#CBD5E1", fontSize: 11, fontFamily: "monospace" }}>
                        ID: {user.$id.slice(0, 10)}...
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <button
                    onClick={() => openAccessModal(user)}
                    style={{
                      ...smallButtonStyle,
                      background: isFullAdmin(user) ? "#F1F5F9" : "#FFF7ED",
                      color: isFullAdmin(user) ? "#475569" : "#C2410C",
                      border: isFullAdmin(user) ? "1px solid #CBD5E1" : "1px solid #FDBA74",
                      fontWeight: 700,
                    }}
                    title="Tick or untick what this staff member can and cannot do"
                  >
                    <KeyRound size={12} /> Access Control
                  </button>
                  <button
                    onClick={() => handleEdit(user)}
                    style={{ ...smallButtonStyle, background: "#EFF6FF", color: "#1D4ED8" }}
                  >
                    <Edit size={12} /> Edit
                  </button>
                  <LoaderButton
                    variant="danger"
                    size="sm"
                    loading={deletingId === user.$id}
                    onClick={async () => {
                      if (!confirm(`Are you sure you want to delete ${user.displayName}?`)) return;
                      setDeletingId(user.$id);
                      try {
                        await clientBundle.databases.deleteDocument(
                          clientBundle.databaseId,
                          COLLECTION,
                          user.$id,
                        );
                        await fetchUsers();
                        setSuccess(`User ${user.displayName} deleted successfully.`);
                        setTimeout(() => setSuccess(null), 4000);
                      } catch (e: any) {
                        setError(e.message);
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                  >
                    <Trash2 size={12} />
                  </LoaderButton>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── MODAL: STAFF ACCESS CONTROL CHECKBOXES ── */}
      {accessModalUser && (() => {
        const targetIsFullAdmin = isFullAdmin(accessModalUser);
        const roleDefaultKeys = getDefaultPermissionsForUser(accessModalUser);
        const roleDefaultSet = new Set(roleDefaultKeys);
        const roleLabel = getStaffProfileLabel(accessModalUser);
        const defaultItems = PERMISSION_CATALOG.filter((p) => roleDefaultSet.has(p.key));
        const extraItems = PERMISSION_CATALOG.filter((p) => !roleDefaultSet.has(p.key));

        const extraByGroup = extraItems.reduce<Record<string, typeof PERMISSION_CATALOG>>(
          (acc, item) => {
            if (!acc[item.group]) acc[item.group] = [];
            acc[item.group].push(item);
            return acc;
          },
          {}
        );

        return (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.6)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              zIndex: 999,
            }}
          >
            <div
              style={{
                background: "#FFFFFF",
                borderRadius: 18,
                width: "100%",
                maxWidth: 820,
                maxHeight: "90vh",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 24px 60px rgba(15, 23, 42, 0.35)",
                overflow: "hidden",
              }}
            >
              {/* Modal Header */}
              <div
                style={{
                  padding: "18px 22px",
                  borderBottom: "1px solid #E2E8F0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  background: "#F8FAFC",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <KeyRound size={18} color="#FF7F50" />
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#0F172A" }}>
                      Staff Access Control — {accessModalUser.displayName}
                    </h3>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 800,
                        background: "#FFF7ED",
                        color: "#C2410C",
                        border: "1px solid #FDBA74",
                      }}
                    >
                      {roleLabel}
                    </span>
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                    @{accessModalUser.username} · {accessModalUser.email} — Tick what this staff
                    member <strong>can</strong> do and untick what they <strong>cannot</strong> do.
                  </p>
                </div>
                <button
                  onClick={() => setAccessModalUser(null)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "#64748B",
                    padding: 4,
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Body */}
              <div style={{ padding: "18px 22px", overflowY: "auto", display: "grid", gap: 18 }}>
                {targetIsFullAdmin && (
                  <div
                    style={{
                      background: "#EFF6FF",
                      border: "1px solid #BFDBFE",
                      borderRadius: 10,
                      padding: "12px 14px",
                      fontSize: 13,
                      color: "#1E40AF",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Lock size={16} /> Full Admin accounts automatically retain access to every
                    action in the system so you can never lock yourself out. To restrict this user,
                    first change their role to Manager, Support (Reception/Kitchen/Services), or
                    Seller.
                  </div>
                )}

                {/* Quick Controls & Admin Dashboard Login Toggle */}
                {!targetIsFullAdmin && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      borderRadius: 12,
                      padding: "12px 14px",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        cursor: "pointer",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#0F172A",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={draftAdminPanelAccess}
                        onChange={(e) => setDraftAdminPanelAccess(e.target.checked)}
                        style={{ width: 17, height: 17, accentColor: "#FF7F50", cursor: "pointer" }}
                      />
                      <span>Allow login to Admin Web Dashboard (shows only ticked tabs)</span>
                    </label>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => setDraftPermissions(new Set(roleDefaultKeys))}
                        style={{
                          ...smallButtonStyle,
                          background: "#EFF6FF",
                          color: "#1D4ED8",
                        }}
                      >
                        <RotateCcw size={12} /> Role Defaults ({roleDefaultKeys.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftPermissions(new Set(ALL_PERMISSION_KEYS))}
                        style={{
                          ...smallButtonStyle,
                          background: "#DCFCE7",
                          color: "#15803D",
                        }}
                      >
                        Select All ({ALL_PERMISSION_KEYS.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftPermissions(new Set())}
                        style={{
                          ...smallButtonStyle,
                          background: "#FEE2E2",
                          color: "#B91C1C",
                        }}
                      >
                        Uncheck All
                      </button>
                    </div>
                  </div>
                )}

                {/* Section 1: This Role's Standard Capabilities */}
                {defaultItems.length > 0 && (
                  <div
                    style={{
                      background: "#FFFBF7",
                      border: "1.5px solid #FDBA74",
                      borderRadius: 12,
                      padding: 16,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: "#9A3412" }}>
                          {roleLabel} — Standard Capabilities
                        </div>
                        <div style={{ fontSize: 12, color: "#C2410C" }}>
                          Untick any box below to remove that ability from {accessModalUser.displayName}.
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 800,
                          color: "#EA580C",
                          background: "#FFEDD5",
                          padding: "3px 9px",
                          borderRadius: 999,
                        }}
                      >
                        {defaultItems.filter((p) => draftPermissions.has(p.key)).length} /{" "}
                        {defaultItems.length} active
                      </span>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                        gap: 10,
                      }}
                    >
                      {defaultItems.map((perm) => {
                        const checked = targetIsFullAdmin || draftPermissions.has(perm.key);
                        return (
                          <label
                            key={perm.key}
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 10,
                              padding: "10px 12px",
                              borderRadius: 10,
                              background: checked ? "#FFFFFF" : "#F8FAFC",
                              border: checked ? "1.5px solid #FF7F50" : "1px solid #E2E8F0",
                              cursor: targetIsFullAdmin ? "not-allowed" : "pointer",
                              opacity: targetIsFullAdmin ? 0.85 : 1,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={targetIsFullAdmin}
                              onChange={() => togglePermissionKey(perm.key)}
                              style={{
                                width: 17,
                                height: 17,
                                marginTop: 2,
                                accentColor: "#FF7F50",
                                cursor: targetIsFullAdmin ? "not-allowed" : "pointer",
                              }}
                            />
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#0F172A" }}>
                                {perm.label}
                              </div>
                              <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                                {perm.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section 2: Additional App Capabilities Admin Can Grant */}
                {Object.keys(extraByGroup).length > 0 && (
                  <div style={{ display: "grid", gap: 14 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: "#334155" }}>
                      Additional App Access (Tick to Grant Extra Capabilities)
                    </div>
                    {Object.entries(extraByGroup).map(([groupName, items]) => (
                      <div
                        key={groupName}
                        style={{
                          border: "1px solid #E2E8F0",
                          borderRadius: 12,
                          padding: 14,
                          background: "#FFFFFF",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: "#475569",
                            textTransform: "uppercase",
                            letterSpacing: 0.5,
                            marginBottom: 10,
                          }}
                        >
                          {groupName}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                            gap: 10,
                          }}
                        >
                          {items.map((perm) => {
                            const checked = targetIsFullAdmin || draftPermissions.has(perm.key);
                            return (
                              <label
                                key={perm.key}
                                style={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  gap: 10,
                                  padding: "9px 11px",
                                  borderRadius: 9,
                                  background: checked ? "#F0FDF4" : "#F8FAFC",
                                  border: checked ? "1.5px solid #22C55E" : "1px solid #E2E8F0",
                                  cursor: targetIsFullAdmin ? "not-allowed" : "pointer",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={targetIsFullAdmin}
                                  onChange={() => togglePermissionKey(perm.key)}
                                  style={{
                                    width: 16,
                                    height: 16,
                                    marginTop: 2,
                                    accentColor: "#16A34A",
                                    cursor: targetIsFullAdmin ? "not-allowed" : "pointer",
                                  }}
                                />
                                <div>
                                  <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A" }}>
                                    {perm.label}
                                  </div>
                                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                                    {perm.description}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: "14px 22px",
                  borderTop: "1px solid #E2E8F0",
                  background: "#F8FAFC",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#334155" }}>
                  Selected:{" "}
                  <strong style={{ color: "#EA580C" }}>
                    {targetIsFullAdmin ? ALL_PERMISSION_KEYS.length : draftPermissions.size}
                  </strong>{" "}
                  of {ALL_PERMISSION_KEYS.length} capabilities
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {!targetIsFullAdmin && accessModalUser.permissionsConfigured && (
                    <LoaderButton
                      loading={savingPermissions}
                      onClick={() => handleSaveAccessPermissions(true)}
                      style={{
                        ...smallButtonStyle,
                        padding: "9px 14px",
                        background: "#EFF6FF",
                        color: "#1D4ED8",
                      }}
                    >
                      <RotateCcw size={13} /> Reset to Role Default
                    </LoaderButton>
                  )}
                  <button
                    type="button"
                    onClick={() => setAccessModalUser(null)}
                    style={{ ...secondaryButtonStyle, padding: "9px 16px" }}
                  >
                    Close
                  </button>
                  {!targetIsFullAdmin && (
                    <LoaderButton
                      loading={savingPermissions}
                      onClick={() => handleSaveAccessPermissions(false)}
                      variant="primary"
                    >
                      Save Access Permissions
                    </LoaderButton>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
