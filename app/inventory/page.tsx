"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../lib/api";
import {
  Package,
  Plus,
  Send,
  Trash2,
  Edit3,
  RefreshCw,
  Search,
  Tag,
  Store,
  CheckCircle2,
  Lock,
  X,
} from "lucide-react";

type StoreId = "store_1" | "store_2";

const STORES: Record<StoreId, { label: string; subtitle: string; color: string; bg: string }> = {
  store_1: {
    label: "Store 1 — Drinks & Beverages",
    subtitle: "All drinks, water, juices, bar & beverage stock",
    color: "#2563EB",
    bg: "#EFF6FF",
  },
  store_2: {
    label: "Store 2 — Food Stuff & Kitchen",
    subtitle: "All food stuff, grains, ingredients & kitchen supplies",
    color: "#059669",
    bg: "#ECFDF5",
  },
};

const UNIT_TYPES = [
  "packs",
  "pieces",
  "cartons",
  "crates",
  "bags",
  "bottles",
  "kg",
  "liters",
  "tins",
  "units",
];

const formatNaira = (n: number) => `₦${Number(n || 0).toLocaleString("en-NG")}`;

export default function InventoryPage() {
  const [activeTab, setActiveTab] = useState<"store_1" | "store_2" | "issued">("store_1");
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [recipients, setRecipients] = useState<any[]>([]);
  const [issuedRecords, setIssuedRecords] = useState<any[]>([]);
  const [issuedSummary, setIssuedSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [issuedDeptFilter, setIssuedDeptFilter] = useState("all");
  const [issuedRecipientFilter, setIssuedRecipientFilter] = useState("all");

  // Category modal + inline category creator
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatStore, setNewCatStore] = useState<StoreId>("store_1");
  const [inlineNewCat, setInlineNewCat] = useState(false);
  const [inlineCatName, setInlineCatName] = useState("");
  const [recipientSearch, setRecipientSearch] = useState("");

  // Item modal (Add / Edit)
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [itemForm, setItemForm] = useState({
    storeId: "store_1" as StoreId,
    category: "",
    name: "",
    quantitySupplied: "",
    quantity: "",
    unit: "packs",
    totalSupplyCostNaira: "",
    supplier: "",
    description: "",
  });

  // Issue Stock modal
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueForm, setIssueForm] = useState({
    recipientUserId: "",
    storeId: "store_1" as StoreId,
    inventoryItemId: "",
    quantityIssued: "1",
    unit: "packs",
    unitValueNaira: "0",
    notes: "",
  });

  const flash = (text: string, type: "success" | "error" = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, catRes, recRes, issRes] = await Promise.all([
        apiRequest<any>("/api/inventory"),
        apiRequest<any>("/api/inventory/categories"),
        apiRequest<any>("/api/inventory/recipients").catch(() => ({ documents: [] })),
        apiRequest<any>("/api/inventory/issued").catch(() => ({ documents: [], summary: null })),
      ]);
      setItems(invRes?.documents || []);
      setCategories(catRes?.documents || []);
      setRecipients(recRes?.documents || []);
      setIssuedRecords(issRes?.documents || []);
      setIssuedSummary(issRes?.summary || null);
    } catch (err: any) {
      flash(err?.message || "Failed to load inventory", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currentStore: StoreId = activeTab === "store_2" ? "store_2" : "store_1";

  const storeCategories = useMemo(
    () => categories.filter((c) => (c.storeId || "store_1") === currentStore),
    [categories, currentStore],
  );

  const formStoreCategories = useMemo(
    () => categories.filter((c) => (c.storeId || "store_1") === itemForm.storeId),
    [categories, itemForm.storeId],
  );

  const issueStoreItems = useMemo(
    () => items.filter((it) => (it.storeId || "store_1") === issueForm.storeId && Number(it.quantity || 0) > 0),
    [items, issueForm.storeId],
  );

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      const st = it.storeId || "store_1";
      if (st !== currentStore) return false;
      if (selectedCategory !== "all" && it.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${it.name || ""} ${it.category || ""} ${it.supplier || ""}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [items, currentStore, selectedCategory, search]);

  const filteredIssued = useMemo(() => {
    return issuedRecords.filter((r) => {
      if (issuedDeptFilter !== "all" && r.recipientDepartment !== issuedDeptFilter) return false;
      if (issuedRecipientFilter !== "all" && String(r.recipientUserId) !== issuedRecipientFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${r.itemName || ""} ${r.recipientName || ""} ${r.category || ""}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [issuedRecords, issuedDeptFilter, issuedRecipientFilter, search]);

  const storeTotals = useMemo(() => {
    const storeList = items.filter((it) => (it.storeId || "store_1") === currentStore);
    const totalSuppliedCost = storeList.reduce((s, it) => s + Number(it.totalSupplyCostNaira || it.totalValue || 0), 0);
    const totalAvailableQty = storeList.reduce((s, it) => s + Number(it.quantity || 0), 0);
    const lowStock = storeList.filter((it) => Number(it.quantity || 0) <= Number(it.minQuantity || 5)).length;
    return { count: storeList.length, totalSuppliedCost, totalAvailableQty, lowStock };
  }, [items, currentStore]);

  const openAddItem = (storeId: StoreId) => {
    const cats = categories.filter((c) => (c.storeId || "store_1") === storeId);
    setEditingItem(null);
    setItemForm({
      storeId,
      category: cats[0]?.name || "",
      name: "",
      quantitySupplied: "",
      quantity: "",
      unit: "packs",
      totalSupplyCostNaira: "",
      supplier: "",
      description: "",
    });
    setShowItemModal(true);
  };

  const openEditItem = (it: any) => {
    setEditingItem(it);
    setItemForm({
      storeId: (it.storeId === "store_2" ? "store_2" : "store_1") as StoreId,
      category: it.category || "",
      name: it.name || "",
      quantitySupplied: String(it.quantitySupplied ?? it.quantity ?? 0),
      quantity: String(it.quantity ?? 0),
      unit: it.unit || "packs",
      totalSupplyCostNaira: String(it.totalSupplyCostNaira ?? it.totalValue ?? 0),
      supplier: it.supplier || "",
      description: it.description || "",
    });
    setShowItemModal(true);
  };

  const openIssueModalForItem = (it?: any) => {
    const st: StoreId = it?.storeId === "store_2" ? "store_2" : currentStore;
    setIssueForm({
      recipientUserId: recipients[0]?._id || "",
      storeId: st,
      inventoryItemId: it?._id || "",
      quantityIssued: "1",
      unit: it?.unit || "packs",
      unitValueNaira: String(it?.unitPrice || 0),
      notes: "",
    });
    setShowIssueModal(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setBusy(true);
    try {
      await apiRequest("/api/inventory/categories", {
        method: "POST",
        body: JSON.stringify({ name: newCatName.trim(), storeId: newCatStore }),
      });
      setNewCatName("");
      setShowCatModal(false);
      flash("Category created!");
      await loadAll();
    } catch (err: any) {
      flash(err?.message || "Failed to create category", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.name.trim() || !itemForm.category.trim()) {
      flash("Item name and category are required", "error");
      return;
    }
    setBusy(true);
    try {
      const supplied = Number(itemForm.quantitySupplied) || 0;
      const available = itemForm.quantity !== "" ? Number(itemForm.quantity) : supplied;
      const totalCost = Number(itemForm.totalSupplyCostNaira) || 0;
      const payload = {
        storeId: itemForm.storeId,
        category: itemForm.category.trim(),
        name: itemForm.name.trim(),
        quantitySupplied: supplied,
        quantity: available,
        unit: itemForm.unit,
        totalSupplyCostNaira: totalCost,
        unitPrice: supplied > 0 && totalCost > 0 ? Math.round((totalCost / supplied) * 100) / 100 : 0,
        supplier: itemForm.supplier.trim(),
        description: itemForm.description.trim(),
      };
      if (editingItem?._id) {
        await apiRequest(`/api/inventory/${editingItem._id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        flash("Inventory item updated!");
      } else {
        await apiRequest("/api/inventory", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flash("Inventory item added!");
      }
      setShowItemModal(false);
      await loadAll();
    } catch (err: any) {
      flash(err?.message || "Failed to save item", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (it: any) => {
    if (!window.confirm(`Delete "${it.name}" from inventory?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/inventory/${it._id}`, { method: "DELETE" });
      flash("Item deleted");
      await loadAll();
    } catch (err: any) {
      flash(err?.message || "Delete failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.recipientUserId || !issueForm.inventoryItemId) {
      flash("Select both recipient and item", "error");
      return;
    }
    setBusy(true);
    try {
      await apiRequest("/api/inventory/issued", {
        method: "POST",
        body: JSON.stringify({
          recipientUserId: issueForm.recipientUserId,
          inventoryItemId: issueForm.inventoryItemId,
          quantityIssued: Number(issueForm.quantityIssued) || 1,
          unit: issueForm.unit,
          unitValueNaira: Number(issueForm.unitValueNaira) || 0,
          notes: issueForm.notes.trim(),
        }),
      });
      setShowIssueModal(false);
      flash("Stock issued successfully!");
      await loadAll();
    } catch (err: any) {
      flash(err?.message || "Failed to issue stock", "error");
    } finally {
      setBusy(false);
    }
  };

  const issueTotalPreview =
    (Number(issueForm.quantityIssued) || 0) * (Number(issueForm.unitValueNaira) || 0);

  return (
    <div style={{ padding: 24, maxWidth: 1360, margin: "0 auto", fontFamily: "Inter, sans-serif" }}>
      {/* Clean Header */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900, color: "#0F172A" }}>
            Inventory &amp; Stock Issuance
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748B" }}>
            Store 1 (Drinks &amp; Beverages) • Store 2 (Food Stuff) • Issue Stock to Sellers &amp; Departments
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            onClick={() => {
              setNewCatStore(currentStore);
              setShowCatModal(true);
            }}
            style={btnSecondary}
          >
            <Tag size={15} /> + New Category
          </button>
          <button onClick={() => openAddItem(currentStore)} style={btnDark}>
            <Plus size={15} /> Upload Item
          </button>
          <button onClick={() => openIssueModalForItem()} style={btnPrimary}>
            <Send size={15} /> Issue to Seller / Dept
          </button>
          <button onClick={loadAll} style={btnSecondary} title="Refresh">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {toast && (
        <div
          style={{
            marginBottom: 16,
            padding: "10px 16px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 700,
            background: toast.type === "success" ? "#ECFDF5" : "#FEF2F2",
            color: toast.type === "success" ? "#065F46" : "#991B1B",
            border: `1px solid ${toast.type === "success" ? "#A7F3D0" : "#FECACA"}`,
          }}
        >
          {toast.text}
        </div>
      )}

      {/* 3 Simple Tabs: Store 1 | Store 2 | Issued Stock */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 20 }}>
        {(["store_1", "store_2"] as StoreId[]).map((sid) => {
          const active = activeTab === sid;
          const meta = STORES[sid];
          const count = items.filter((i) => (i.storeId || "store_1") === sid).length;
          return (
            <button
              key={sid}
              onClick={() => {
                setActiveTab(sid);
                setSelectedCategory("all");
              }}
              style={{
                textAlign: "left",
                padding: 16,
                borderRadius: 14,
                border: `2px solid ${active ? meta.color : "#E2E8F0"}`,
                background: active ? meta.bg : "#FFFFFF",
                cursor: "pointer",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 900, fontSize: 15, color: active ? meta.color : "#0F172A" }}>
                  <Store size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                  {meta.label}
                </span>
                <span style={{ fontSize: 12, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "#fff", color: meta.color }}>
                  {count} items
                </span>
              </div>
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>{meta.subtitle}</div>
            </button>
          );
        })}

        <button
          onClick={() => setActiveTab("issued")}
          style={{
            textAlign: "left",
            padding: 16,
            borderRadius: 14,
            border: `2px solid ${activeTab === "issued" ? "#EA580C" : "#E2E8F0"}`,
            background: activeTab === "issued" ? "#FFF7ED" : "#FFFFFF",
            cursor: "pointer",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 900, fontSize: 15, color: activeTab === "issued" ? "#EA580C" : "#0F172A" }}>
              <Send size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
              Issued Stock Ledger
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "#fff", color: "#EA580C" }}>
              {issuedRecords.length} records
            </span>
          </div>
          <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
            Track items issued to Sellers, Reception, Kitchen &amp; Service (Cash Point)
          </div>
        </button>
      </div>

      {/* Store 1 or Store 2 Content */}
      {activeTab !== "issued" ? (
        <>
          {/* Store KPIs */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div style={kpiCard}>
              <div style={kpiLabel}>Items in Store</div>
              <div style={kpiVal}>{storeTotals.count}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Total Available Units</div>
              <div style={kpiVal}>{storeTotals.totalAvailableQty.toLocaleString()}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Total Supply Cost (₦)</div>
              <div style={{ ...kpiVal, color: "#059669" }}>{formatNaira(storeTotals.totalSuppliedCost)}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Low / Out of Stock</div>
              <div style={{ ...kpiVal, color: storeTotals.lowStock > 0 ? "#DC2626" : "#0F172A" }}>
                {storeTotals.lowStock}
              </div>
            </div>
          </div>

          {/* Categories + Search Bar */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <button
                onClick={() => setSelectedCategory("all")}
                style={pillStyle(selectedCategory === "all")}
              >
                All Categories
              </button>
              {storeCategories.map((c) => (
                <button
                  key={c._id}
                  onClick={() => setSelectedCategory(c.name)}
                  style={pillStyle(selectedCategory === c.name)}
                >
                  {c.icon ? `${c.icon} ` : ""}{c.name}
                </button>
              ))}
            </div>
            <div style={{ position: "relative", minWidth: 240 }}>
              <Search size={14} color="#94A3B8" style={{ position: "absolute", left: 10, top: 11 }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items..."
                style={{ ...inputStyle, paddingLeft: 32 }}
              />
            </div>
          </div>

          {/* Items Table */}
          <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #E2E8F0", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", textAlign: "left", color: "#475569", fontSize: 11, textTransform: "uppercase" }}>
                  <th style={th}>Item Name</th>
                  <th style={th}>Category</th>
                  <th style={th}>Unit</th>
                  <th style={th}>Supplied</th>
                  <th style={th}>Available Now</th>
                  <th style={th}>Supply Cost (₦)</th>
                  <th style={th}>Unit Cost (₦)</th>
                  <th style={{ ...th, textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} style={{ padding: 32, textAlign: "center", color: "#64748B" }}>Loading store inventory...</td></tr>
                ) : filteredItems.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding: 36, textAlign: "center", color: "#94A3B8" }}>No items in this store yet. Click &quot;Upload Item&quot; to add stock.</td></tr>
                ) : (
                  filteredItems.map((it) => {
                    const avail = Number(it.quantity || 0);
                    return (
                      <tr key={it._id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                        <td style={td}>
                          <div style={{ fontWeight: 800, color: "#0F172A" }}>{it.name}</div>
                          {it.supplier && <div style={{ fontSize: 11, color: "#64748B" }}>Supplier: {it.supplier}</div>}
                        </td>
                        <td style={td}>
                          <span style={{ background: "#F1F5F9", padding: "3px 8px", borderRadius: 6, fontSize: 11.5, fontWeight: 700 }}>
                            {it.category}
                          </span>
                        </td>
                        <td style={td}>{it.unit || "pieces"}</td>
                        <td style={td}>{Number(it.quantitySupplied ?? it.quantity ?? 0).toLocaleString()}</td>
                        <td style={td}>
                          <span style={{ fontWeight: 900, color: avail <= 0 ? "#DC2626" : avail <= 5 ? "#D97706" : "#059669" }}>
                            {avail.toLocaleString()}
                          </span>
                        </td>
                        <td style={td}>{formatNaira(it.totalSupplyCostNaira || it.totalValue || 0)}</td>
                        <td style={td}>{formatNaira(it.unitPrice || 0)}</td>
                        <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                          <button
                            disabled={avail <= 0}
                            onClick={() => openIssueModalForItem(it)}
                            style={{ ...miniBtn, background: "#FFF7ED", color: "#EA580C", marginRight: 6, opacity: avail <= 0 ? 0.45 : 1 }}
                          >
                            <Send size={12} /> Issue
                          </button>
                          <button onClick={() => openEditItem(it)} style={{ ...miniBtn, background: "#EFF6FF", color: "#2563EB", marginRight: 6 }}>
                            <Edit3 size={12} />
                          </button>
                          <button onClick={() => handleDeleteItem(it)} style={{ ...miniBtn, background: "#FEF2F2", color: "#DC2626" }}>
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* Issued Stock Ledger Tab */
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div style={kpiCard}>
              <div style={kpiLabel}>Total Issuances</div>
              <div style={kpiVal}>{issuedSummary?.totalRecords ?? issuedRecords.length}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Total Qty Issued</div>
              <div style={kpiVal}>{Number(issuedSummary?.totalQuantity || 0).toLocaleString()}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Total Value Issued (₦)</div>
              <div style={{ ...kpiVal, color: "#EA580C" }}>{formatNaira(issuedSummary?.totalValueNaira || 0)}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Published / Private</div>
              <div style={kpiVal}>
                {issuedSummary?.publishedCount ?? 0} / {issuedSummary?.privateCount ?? 0}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {["all", "seller", "reception", "kitchen", "services"].map((dept) => (
              <button key={dept} onClick={() => setIssuedDeptFilter(dept)} style={pillStyle(issuedDeptFilter === dept)}>
                {dept === "services" ? "Service (Cash Point)" : dept.toUpperCase()}
              </button>
            ))}
            <select
              value={issuedRecipientFilter}
              onChange={(e) => setIssuedRecipientFilter(e.target.value)}
              style={{ ...inputStyle, width: 220 }}
            >
              <option value="all">All Recipients</option>
              {recipients.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.displayName} ({r.department})
                </option>
              ))}
            </select>
          </div>

          <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #E2E8F0", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", textAlign: "left", color: "#475569", fontSize: 11, textTransform: "uppercase" }}>
                  <th style={th}>Date</th>
                  <th style={th}>Recipient</th>
                  <th style={th}>Store / Category</th>
                  <th style={th}>Item</th>
                  <th style={th}>Qty Issued</th>
                  <th style={th}>Value Each</th>
                  <th style={th}>Total Value</th>
                  <th style={th}>MiniMart Status</th>
                  <th style={th}>Issued By</th>
                </tr>
              </thead>
              <tbody>
                {filteredIssued.length === 0 ? (
                  <tr><td colSpan={9} style={{ padding: 36, textAlign: "center", color: "#94A3B8" }}>No stock issued yet.</td></tr>
                ) : (
                  filteredIssued.map((r) => (
                    <tr key={r._id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                      <td style={td}>{r.issuedAt ? new Date(r.issuedAt).toLocaleDateString() : "—"}</td>
                      <td style={td}>
                        <div style={{ fontWeight: 800 }}>{r.recipientName}</div>
                        <div style={{ fontSize: 11, color: "#64748B", textTransform: "uppercase" }}>
                          {r.recipientDepartment === "services" ? "Service (Cash Point)" : r.recipientDepartment}
                        </div>
                      </td>
                      <td style={td}>
                        <div style={{ fontWeight: 700, fontSize: 12 }}>
                          {r.storeId === "store_2" ? "Store 2 (Food)" : "Store 1 (Drinks)"}
                        </div>
                        <div style={{ fontSize: 11, color: "#64748B" }}>{r.category}</div>
                      </td>
                      <td style={{ ...td, fontWeight: 800 }}>{r.itemName}</td>
                      <td style={td}>
                        <strong>{r.quantityIssued}</strong> {r.unit}
                      </td>
                      <td style={td}>{formatNaira(r.unitValueNaira)}</td>
                      <td style={{ ...td, fontWeight: 900, color: "#059669" }}>{formatNaira(r.totalValueNaira)}</td>
                      <td style={td}>
                        {r.isPublished ? (
                          <span style={{ background: "#ECFDF5", color: "#059669", padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <CheckCircle2 size={12} /> Published ({formatNaira(r.sellingPriceNaira)})
                          </span>
                        ) : (
                          <span style={{ background: "#F1F5F9", color: "#475569", padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Lock size={11} /> Private Record
                          </span>
                        )}
                      </td>
                      <td style={td}>{r.issuedByName || "Admin"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Create Category Modal */}
      {showCatModal && (
        <div style={modalBackdrop} onClick={() => setShowCatModal(false)}>
          <form style={modalCard} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveCategory}>
            <div style={modalHead}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>New Store Category</h3>
              <button type="button" onClick={() => setShowCatModal(false)} style={iconClose}><X size={18} /></button>
            </div>
            <label style={labelStyle}>Store</label>
            <select
              value={newCatStore}
              onChange={(e) => setNewCatStore(e.target.value as StoreId)}
              style={inputStyle}
            >
              <option value="store_1">Store 1 — Drinks &amp; Beverages</option>
              <option value="store_2">Store 2 — Food Stuff &amp; Kitchen</option>
            </select>
            <label style={labelStyle}>Category Name *</label>
            <input
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder={newCatStore === "store_1" ? "e.g. Soft Drinks, Water, Energy Drinks" : "e.g. Rice & Grains, Cooking Oil, Spices"}
              style={inputStyle}
            />
            <button disabled={busy} type="submit" style={{ ...btnPrimary, width: "100%", justifyContent: "center", marginTop: 14 }}>
              {busy ? "Saving..." : "Create Category"}
            </button>
          </form>
        </div>
      )}

      {/* Upload / Edit Inventory Item Modal */}
      {showItemModal && (
        <div style={modalBackdrop} onClick={() => setShowItemModal(false)}>
          <form style={{ ...modalCard, maxWidth: 520 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveItem}>
            <div style={modalHead}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>
                {editingItem ? "Edit Inventory Item" : "Upload Inventory Item"}
              </h3>
              <button type="button" onClick={() => setShowItemModal(false)} style={iconClose}><X size={18} /></button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={labelStyle}>Store *</label>
                <select
                  value={itemForm.storeId}
                  onChange={(e) => setItemForm({ ...itemForm, storeId: e.target.value as StoreId, category: "" })}
                  style={inputStyle}
                >
                  <option value="store_1">Store 1 — Drinks</option>
                  <option value="store_2">Store 2 — Food Stuff</option>
                </select>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label style={labelStyle}>Category *</label>
                  <button
                    type="button"
                    onClick={() => setInlineNewCat((v) => !v)}
                    style={{ background: "none", border: "none", color: "#2563EB", fontSize: 11, fontWeight: 800, cursor: "pointer", marginTop: 8 }}
                  >
                    {inlineNewCat ? "Select Existing" : "+ Create New"}
                  </button>
                </div>
                {inlineNewCat ? (
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      value={inlineCatName}
                      onChange={(e) => setInlineCatName(e.target.value)}
                      placeholder="New category name"
                      style={inputStyle}
                    />
                    <button
                      type="button"
                      disabled={busy || !inlineCatName.trim()}
                      onClick={async () => {
                        if (!inlineCatName.trim()) return;
                        setBusy(true);
                        try {
                          const created = await apiRequest<any>("/api/inventory/categories", {
                            method: "POST",
                            body: JSON.stringify({ name: inlineCatName.trim(), storeId: itemForm.storeId }),
                          });
                          setCategories((prev) => [...prev, created]);
                          setItemForm({ ...itemForm, category: created.name || inlineCatName.trim() });
                          setInlineCatName("");
                          setInlineNewCat(false);
                          flash("Category created!");
                        } catch (err: any) {
                          flash(err?.message || "Failed to create category", "error");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      style={{ ...btnDark, padding: "0 10px", fontSize: 11.5 }}
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    required
                    value={itemForm.category}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="">Select category...</option>
                    {formStoreCategories.map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <label style={labelStyle}>Item Name *</label>
            <input
              required
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              placeholder="e.g. Coca-Cola 50cl, Golden Penny Rice 50kg"
              style={inputStyle}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <div>
                <label style={labelStyle}>Qty Supplied *</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={itemForm.quantitySupplied}
                  onChange={(e) =>
                    setItemForm({
                      ...itemForm,
                      quantitySupplied: e.target.value,
                      quantity: editingItem ? itemForm.quantity : e.target.value,
                    })
                  }
                  placeholder="e.g. 50"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Unit Type *</label>
                <select
                  value={itemForm.unit}
                  onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                  style={inputStyle}
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Available Now *</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={itemForm.quantity}
                  onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
                  placeholder="e.g. 50"
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={labelStyle}>Total Supply Cost (₦) *</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={itemForm.totalSupplyCostNaira}
                  onChange={(e) => setItemForm({ ...itemForm, totalSupplyCostNaira: e.target.value })}
                  placeholder="e.g. 150000"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Supplier (optional)</label>
                <input
                  value={itemForm.supplier}
                  onChange={(e) => setItemForm({ ...itemForm, supplier: e.target.value })}
                  placeholder="Vendor name"
                  style={inputStyle}
                />
              </div>
            </div>

            <button disabled={busy} type="submit" style={{ ...btnPrimary, width: "100%", justifyContent: "center", marginTop: 14 }}>
              {busy ? "Saving..." : editingItem ? "Update Item" : "Save to Store"}
            </button>
          </form>
        </div>
      )}

      {/* Issue Stock Modal */}
      {showIssueModal && (
        <div style={modalBackdrop} onClick={() => setShowIssueModal(false)}>
          <form style={{ ...modalCard, maxWidth: 520 }} onClick={(e) => e.stopPropagation()} onSubmit={handleIssueSubmit}>
            <div style={modalHead}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>Issue Stock to Seller / Department</h3>
              <button type="button" onClick={() => setShowIssueModal(false)} style={iconClose}><X size={18} /></button>
            </div>

            <label style={labelStyle}>Select Seller Account *</label>
            <input
              value={recipientSearch}
              onChange={(e) => setRecipientSearch(e.target.value)}
              placeholder="Search seller..."
              style={{ ...inputStyle, marginBottom: 6 }}
            />
            <select
              required
              value={issueForm.recipientUserId}
              onChange={(e) => setIssueForm({ ...issueForm, recipientUserId: e.target.value })}
              style={inputStyle}
            >
              <option value="">Choose seller account...</option>
              {recipients
                .filter((r) =>
                  !recipientSearch.trim() ||
                  `${r.displayName} ${r.username} ${r.email || ""} ${r.departmentLabel || r.department || ""}`
                    .toLowerCase()
                    .includes(recipientSearch.toLowerCase()),
                )
                .map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.displayName} (@{r.username}) —{" "}
                    {r.departmentLabel ||
                      (r.department === "services" ? "Service (Cash Point)" : r.department || "Seller")}
                  </option>
                ))}
            </select>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={labelStyle}>From Store *</label>
                <select
                  value={issueForm.storeId}
                  onChange={(e) => setIssueForm({ ...issueForm, storeId: e.target.value as StoreId, inventoryItemId: "" })}
                  style={inputStyle}
                >
                  <option value="store_1">Store 1 — Drinks</option>
                  <option value="store_2">Store 2 — Food Stuff</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Select Item *</label>
                <select
                  required
                  value={issueForm.inventoryItemId}
                  onChange={(e) => {
                    const picked = items.find((i) => i._id === e.target.value);
                    setIssueForm({
                      ...issueForm,
                      inventoryItemId: e.target.value,
                      unit: picked?.unit || issueForm.unit,
                      unitValueNaira: String(picked?.unitPrice || 0),
                    });
                  }}
                  style={inputStyle}
                >
                  <option value="">Choose item...</option>
                  {issueStoreItems.map((it) => (
                    <option key={it._id} value={it._id}>
                      {it.name} ({it.quantity} {it.unit} avail)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <div>
                <label style={labelStyle}>Qty to Issue *</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={issueForm.quantityIssued}
                  onChange={(e) => setIssueForm({ ...issueForm, quantityIssued: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Unit</label>
                <select
                  value={issueForm.unit}
                  onChange={(e) => setIssueForm({ ...issueForm, unit: e.target.value })}
                  style={inputStyle}
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Value Each (₦) *</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={issueForm.unitValueNaira}
                  onChange={(e) => setIssueForm({ ...issueForm, unitValueNaira: e.target.value })}
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ background: "#FFF7ED", border: "1px solid #FDBA74", borderRadius: 10, padding: "10px 14px", marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#9A3412" }}>Total Value Issued:</span>
              <span style={{ fontSize: 18, fontWeight: 900, color: "#EA580C" }}>{formatNaira(issueTotalPreview)}</span>
            </div>

            <label style={labelStyle}>Notes (optional)</label>
            <input
              value={issueForm.notes}
              onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })}
              placeholder="e.g. Morning shift stock"
              style={inputStyle}
            />

            <button disabled={busy} type="submit" style={{ ...btnPrimary, width: "100%", justifyContent: "center", marginTop: 14 }}>
              {busy ? "Issuing..." : "Confirm & Issue Stock"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

const th: React.CSSProperties = { padding: "12px 14px", fontWeight: 800 };
const td: React.CSSProperties = { padding: "12px 14px", verticalAlign: "middle" };
const kpiCard: React.CSSProperties = { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14, padding: 14 };
const kpiLabel: React.CSSProperties = { fontSize: 11, fontWeight: 800, color: "#64748B", textTransform: "uppercase" };
const kpiVal: React.CSSProperties = { fontSize: 22, fontWeight: 900, color: "#0F172A", marginTop: 4 };
const btnPrimary: React.CSSProperties = {
  background: "#EA580C", color: "#fff", border: "none", borderRadius: 10, padding: "9px 14px",
  fontSize: 13, fontWeight: 800, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
};
const btnDark: React.CSSProperties = {
  background: "#0F172A", color: "#fff", border: "none", borderRadius: 10, padding: "9px 14px",
  fontSize: 13, fontWeight: 800, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
};
const btnSecondary: React.CSSProperties = {
  background: "#fff", color: "#0F172A", border: "1px solid #CBD5E1", borderRadius: 10, padding: "9px 12px",
  fontSize: 13, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6,
};
const miniBtn: React.CSSProperties = {
  border: "none", borderRadius: 7, padding: "5px 9px", fontSize: 11.5, fontWeight: 800,
  cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4,
};
const pillStyle = (active: boolean): React.CSSProperties => ({
  padding: "6px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: "pointer",
  border: `1px solid ${active ? "#0F172A" : "#CBD5E1"}`,
  background: active ? "#0F172A" : "#fff",
  color: active ? "#fff" : "#475569",
});
const inputStyle: React.CSSProperties = {
  width: "100%", padding: "9px 11px", borderRadius: 9, border: "1px solid #CBD5E1", fontSize: 13, background: "#fff",
};
const labelStyle: React.CSSProperties = {
  display: "block", fontSize: 11.5, fontWeight: 800, color: "#475569", marginTop: 10, marginBottom: 4,
};
const modalBackdrop: React.CSSProperties = {
  position: "fixed", inset: 0, background: "rgba(15,23,42,0.55)", zIndex: 60,
  display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
};
const modalCard: React.CSSProperties = {
  background: "#fff", borderRadius: 16, padding: 20, width: "100%", maxWidth: 440,
  boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
};
const modalHead: React.CSSProperties = {
  display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10,
};
const iconClose: React.CSSProperties = {
  background: "transparent", border: "none", cursor: "pointer", color: "#64748B",
};
