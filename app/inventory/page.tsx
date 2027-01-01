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
  Upload,
  TrendingUp,
} from "lucide-react";

type StoreId = string;

const DEFAULT_STORES = [
  { _id: "store_1", key: "store_1", name: "Store 1 — Drinks & Beverages", description: "All drinks, water, juices, bar & beverage stock" },
  { _id: "store_2", key: "store_2", name: "Store 2 — Food Stuff & Kitchen", description: "All food items, ingredients & kitchen supplies" },
];

const STORES: Record<string, { label: string; subtitle: string; color: string; bg: string }> = {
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
  const [activeTab, setActiveTab] = useState<string>("store_1");
  const [stores, setStores] = useState<any[]>(DEFAULT_STORES);
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [editingStore, setEditingStore] = useState<any | null>(null);
  const [storeNameInput, setStoreNameInput] = useState("");
  const [storeDescInput, setStoreDescInput] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [recipients, setRecipients] = useState<any[]>([]);
  const [issuedRecords, setIssuedRecords] = useState<any[]>([]);
  const [issuedSummary, setIssuedSummary] = useState<any>(null);
  const [salesReport, setSalesReport] = useState<any>(null);
  const [salesSellerFilter, setSalesSellerFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Bulk Upload modal
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkMode, setBulkMode] = useState<"paste" | "table">("paste");
  const [bulkStore, setBulkStore] = useState<StoreId>("store_1");
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkUnit, setBulkUnit] = useState("packs");
  const [bulkText, setBulkText] = useState("");
  const [bulkRows, setBulkRows] = useState<
    Array<{ name: string; quantitySupplied: string; unit: string; totalSupplyCostNaira: string }>
  >([]);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [issuedDeptFilter, setIssuedDeptFilter] = useState("all");
  const [issuedRecipientFilter, setIssuedRecipientFilter] = useState("all");

  // Category modal + inline category creator
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<any | null>(null);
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

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [invRes, catRes, recRes, issRes, salesRes, storesRes] = await Promise.all([
        apiRequest<any>("/api/inventory"),
        apiRequest<any>("/api/inventory/categories"),
        apiRequest<any>("/api/inventory/recipients").catch(() => ({ documents: [] })),
        apiRequest<any>("/api/inventory/issued").catch(() => ({ documents: [], summary: null })),
        apiRequest<any>("/api/inventory/seller-sales").catch(() => null),
        apiRequest<any>("/api/inventory/stores").catch(() => ({ documents: [] })),
      ]);
      setItems(invRes?.documents || []);
      setCategories(catRes?.documents || []);
      setRecipients(recRes?.documents || []);
      setIssuedRecords(issRes?.documents || []);
      setIssuedSummary(issRes?.summary || null);
      setSalesReport(salesRes || null);
      if (Array.isArray(storesRes?.documents) && storesRes.documents.length > 0) {
        setStores(storesRes.documents);
      }
    } catch (err: any) {
      flash(err?.message || "Failed to load inventory", "error");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currentStore: StoreId = activeTab === "issued" || activeTab === "sales" ? "store_1" : activeTab;

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeNameInput.trim()) return;
    setBusy(true);
    try {
      if (editingStore && editingStore._id && !["store_1", "store_2"].includes(editingStore._id)) {
        await apiRequest(`/api/inventory/stores/${editingStore._id}`, {
          method: "PUT",
          body: JSON.stringify({ name: storeNameInput.trim(), description: storeDescInput.trim() }),
        });
        flash("Store updated!");
      } else {
        await apiRequest("/api/inventory/stores", {
          method: "POST",
          body: JSON.stringify({ name: storeNameInput.trim(), description: storeDescInput.trim() }),
        });
        flash("New store created!");
      }
      setEditingStore(null);
      setStoreNameInput("");
      setStoreDescInput("");
      await loadAll(true);
    } catch (err: any) {
      flash(err?.message || "Failed to save store", "error");
    } finally {
      setBusy(false);
    }
  };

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

  const openBulkModal = (storeId: StoreId) => {
    const cats = categories.filter((c) => (c.storeId || "store_1") === storeId);
    setBulkStore(storeId);
    setBulkCategory(cats[0]?.name || (storeId === "store_1" ? "Drinks & Beverages" : "Foodstuff"));
    setBulkUnit("packs");
    setBulkMode("paste");
    setBulkText("");
    setBulkRows(
      Array.from({ length: 5 }, () => ({
        name: "",
        quantitySupplied: "",
        unit: "packs",
        totalSupplyCostNaira: "",
      }))
    );
    setShowBulkModal(true);
  };

  const parseBulkLines = (raw: string, defaultUnit: string) => {
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[,\t|]+/).map((p) => p.trim());
        const name = parts[0] || "";
        const qty = parts[1] && !Number.isNaN(Number(parts[1])) ? parts[1] : "";
        const cost = parts[2] && !Number.isNaN(Number(parts[2])) ? parts[2] : "";
        return { name, quantitySupplied: qty, unit: defaultUnit, totalSupplyCostNaira: cost };
      })
      .filter((r) => r.name && r.name.toLowerCase() !== "name" && r.name.toLowerCase() !== "item name");
  };

  const handleBulkCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      const parsed = parseBulkLines(content, bulkUnit);
      if (parsed.length === 0) {
        flash("No valid item rows found in CSV file", "error");
        return;
      }
      setBulkRows(parsed);
      setBulkMode("table");
      flash(`Loaded ${parsed.length} items from CSV — review & click Upload All`);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rowsToSave =
      bulkMode === "paste"
        ? parseBulkLines(bulkText, bulkUnit)
        : bulkRows.filter((r) => r.name.trim());
    if (rowsToSave.length === 0) {
      flash("Enter at least one item name to upload", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<any>("/api/inventory/bulk", {
        method: "POST",
        body: JSON.stringify({
          storeId: bulkStore,
          category: bulkCategory.trim() || (bulkStore === "store_1" ? "Drinks & Beverages" : "Foodstuff"),
          unit: bulkUnit,
          items: rowsToSave.map((r) => ({
            name: r.name.trim(),
            quantitySupplied: Number(r.quantitySupplied) || 0,
            quantity: Number(r.quantitySupplied) || 0,
            unit: r.unit || bulkUnit,
            totalSupplyCostNaira: Number(r.totalSupplyCostNaira) || 0,
          })),
        }),
      });
      setShowBulkModal(false);
      flash(res?.message || `Uploaded ${rowsToSave.length} items!`);
      await loadAll(true);
    } catch (err: any) {
      flash(err?.message || "Bulk upload failed", "error");
    } finally {
      setBusy(false);
    }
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
      if (editingCat?._id) {
        await apiRequest(`/api/inventory/categories/${editingCat._id}`, {
          method: "PUT",
          body: JSON.stringify({ name: newCatName.trim(), storeId: newCatStore }),
        });
        flash("Category updated!");
      } else {
        await apiRequest("/api/inventory/categories", {
          method: "POST",
          body: JSON.stringify({ name: newCatName.trim(), storeId: newCatStore }),
        });
        flash("Category created!");
      }
      setEditingCat(null);
      setNewCatName("");
      await loadAll(true);
    } catch (err: any) {
      flash(err?.message || "Failed to save category", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCategory = async (cat: any) => {
    const key = `cat-${cat._id}`;
    if (confirmDeleteId !== key) {
      setConfirmDeleteId(key);
      return;
    }
    setConfirmDeleteId(null);
    setBusyId(key);
    try {
      await apiRequest(`/api/inventory/categories/${cat._id}`, { method: "DELETE" });
      setCategories((prev) => prev.filter((c) => c._id !== cat._id));
      if (selectedCategory === cat.name) setSelectedCategory("all");
      if (editingCat?._id === cat._id) {
        setEditingCat(null);
        setNewCatName("");
      }
      flash(`Category "${cat.name}" deleted`);
      await loadAll(true);
    } catch (err: any) {
      flash(err?.message || "Failed to delete category", "error");
    } finally {
      setBusyId(null);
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
      await loadAll(true);
    } catch (err: any) {
      flash(err?.message || "Failed to save item", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (it: any) => {
    const key = `item-${it._id}`;
    if (confirmDeleteId !== key) {
      setConfirmDeleteId(key);
      return;
    }
    setConfirmDeleteId(null);
    setBusyId(key);
    try {
      await apiRequest(`/api/inventory/${it._id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((x) => x._id !== it._id));
      flash(`"${it.name}" deleted`);
      await loadAll(true);
    } catch (err: any) {
      flash(err?.message || "Delete failed", "error");
    } finally {
      setBusyId(null);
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
      await loadAll(true);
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
              setEditingCat(null);
              setNewCatName("");
              setNewCatStore(currentStore);
              setShowCatModal(true);
            }}
            style={btnSecondary}
          >
            <Tag size={15} /> Manage Categories
          </button>
          <button onClick={() => openAddItem(currentStore)} style={btnDark}>
            <Plus size={15} /> Upload Item
          </button>
          <button onClick={() => openBulkModal(currentStore)} style={{ ...btnSecondary, borderColor: "#2563EB", color: "#2563EB" }}>
            <Upload size={15} /> Bulk Upload (20+)
          </button>
          <button onClick={() => openIssueModalForItem()} style={btnPrimary}>
            <Send size={15} /> Issue to Seller / Dept
          </button>
          <button onClick={() => loadAll(false)} style={btnSecondary} title="Refresh">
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

      {/* Dynamic Store Tabs + Issued Stock + Seller Sales */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <button
          type="button"
          onClick={() => {
            setEditingStore(null);
            setStoreNameInput("");
            setStoreDescInput("");
            setShowStoreModal(true);
          }}
          style={{
            padding: "8px 14px",
            borderRadius: 10,
            border: "1.5px solid #2563EB",
            background: "#EFF6FF",
            color: "#1D4ED8",
            fontWeight: 800,
            fontSize: 12.5,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Store size={14} /> Manage / Create Stores
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 20 }}>
        {stores.map((st, idx) => {
          const sid = st.key || "store_1";
          const active = activeTab === sid;
          const color = idx === 0 ? "#2563EB" : idx === 1 ? "#059669" : "#7C3AED";
          const bg = idx === 0 ? "#EFF6FF" : idx === 1 ? "#ECFDF5" : "#F5F3FF";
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
                border: `2px solid ${active ? color : "#E2E8F0"}`,
                background: active ? bg : "#FFFFFF",
                cursor: "pointer",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <span style={{ fontWeight: 900, fontSize: 14.5, color: active ? color : "#0F172A" }}>
                  <Store size={15} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                  {st.name}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "#fff", color }}>
                  {count} items
                </span>
              </div>
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>{st.description || "Custom inventory store"}</div>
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

        <button
          onClick={() => setActiveTab("sales")}
          style={{
            textAlign: "left",
            padding: 16,
            borderRadius: 14,
            border: `2px solid ${activeTab === "sales" ? "#7C3AED" : "#E2E8F0"}`,
            background: activeTab === "sales" ? "#F5F3FF" : "#FFFFFF",
            cursor: "pointer",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 900, fontSize: 15, color: activeTab === "sales" ? "#7C3AED" : "#0F172A" }}>
              <TrendingUp size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
              Seller Sales &amp; Remaining
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "#fff", color: "#7C3AED" }}>
              {Number(salesReport?.summary?.totalSoldQty || 0)} sold
            </span>
          </div>
          <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
            Live Issued → Sold → Remaining stock &amp; Cash / POS / Paystack sales
          </div>
        </button>
      </div>

      {/* Store 1 or Store 2 Content */}
      {activeTab !== "issued" && activeTab !== "sales" ? (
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
                <div key={c._id} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                  <button
                    onClick={() => setSelectedCategory(c.name)}
                    style={pillStyle(selectedCategory === c.name)}
                  >
                    {c.icon ? `${c.icon} ` : ""}{c.name}
                  </button>
                  <button
                    type="button"
                    title="Edit category"
                    onClick={() => {
                      setEditingCat(c);
                      setNewCatName(c.name);
                      setNewCatStore((c.storeId === "store_2" ? "store_2" : "store_1") as StoreId);
                      setShowCatModal(true);
                    }}
                    style={{ ...miniBtn, padding: "4px 6px", background: "#EFF6FF", color: "#2563EB" }}
                  >
                    <Edit3 size={11} />
                  </button>
                  <button
                    type="button"
                    title="Delete category"
                    disabled={busyId === `cat-${c._id}`}
                    onClick={() => handleDeleteCategory(c)}
                    style={{
                      ...miniBtn,
                      padding: "4px 7px",
                      background: confirmDeleteId === `cat-${c._id}` ? "#DC2626" : "#FEF2F2",
                      color: confirmDeleteId === `cat-${c._id}` ? "#fff" : "#DC2626",
                    }}
                  >
                    {busyId === `cat-${c._id}` ? "..." : confirmDeleteId === `cat-${c._id}` ? "Confirm?" : <Trash2 size={11} />}
                  </button>
                </div>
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
                          <button
                            disabled={busyId === `item-${it._id}`}
                            onClick={() => handleDeleteItem(it)}
                            style={{
                              ...miniBtn,
                              background: confirmDeleteId === `item-${it._id}` ? "#DC2626" : "#FEF2F2",
                              color: confirmDeleteId === `item-${it._id}` ? "#fff" : "#DC2626",
                            }}
                          >
                            {busyId === `item-${it._id}` ? "Deleting..." : confirmDeleteId === `item-${it._id}` ? "Confirm?" : <Trash2 size={12} />}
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
      ) : activeTab === "issued" ? (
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
                  <th style={th}>Issued / Sold / Left</th>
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
                        <div>
                          <strong>{r.quantityIssued}</strong> {r.unit} issued
                        </div>
                        <div style={{ fontSize: 11, marginTop: 2 }}>
                          <span style={{ color: "#EA580C", fontWeight: 800 }}>{Number(r.quantitySold || 0)} sold</span>
                          {" • "}
                          <span style={{ color: "#059669", fontWeight: 800 }}>
                            {Math.max(0, Number(r.quantityIssued || 0) - Number(r.quantitySold || 0))} left
                          </span>
                        </div>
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
      ) : null}

      {activeTab === "sales" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div style={kpiCard}>
              <div style={kpiLabel}>Issued → Sold → Remaining</div>
              <div style={{ ...kpiVal, fontSize: 18 }}>
                {Number(salesReport?.summary?.totalIssuedQty || 0)} →{" "}
                <span style={{ color: "#EA580C" }}>{Number(salesReport?.summary?.totalSoldQty || 0)}</span> →{" "}
                <span style={{ color: "#059669" }}>{Number(salesReport?.summary?.totalRemainingQty || 0)}</span>
              </div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Total Sales Revenue</div>
              <div style={{ ...kpiVal, color: "#059669" }}>
                {formatNaira(salesReport?.summary?.totalSalesRevenueNaira || 0)}
              </div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Cash Collected</div>
              <div style={kpiVal}>{formatNaira(salesReport?.summary?.cashRevenueNaira || 0)}</div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>POS / Transfer</div>
              <div style={{ ...kpiVal, color: "#2563EB" }}>
                {formatNaira(salesReport?.summary?.posTransferRevenueNaira || 0)}
              </div>
            </div>
            <div style={kpiCard}>
              <div style={kpiLabel}>Paystack Online</div>
              <div style={{ ...kpiVal, color: "#7C3AED" }}>
                {formatNaira(salesReport?.summary?.paystackRevenueNaira || 0)}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14, flexWrap: "wrap" }}>
            <select
              value={salesSellerFilter}
              onChange={(e) => setSalesSellerFilter(e.target.value)}
              style={{ ...inputStyle, width: 260 }}
            >
              <option value="all">All Sellers / Departments</option>
              {(salesReport?.bySeller || []).map((s: any) => (
                <option key={s.sellerId || s.sellerName} value={s.sellerId || s.sellerName}>
                  {s.sellerName} ({s.departmentLabel})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "grid", gap: 14, marginBottom: 20 }}>
            {(salesReport?.bySeller || [])
              .filter((s: any) => salesSellerFilter === "all" || (s.sellerId || s.sellerName) === salesSellerFilter)
              .map((s: any) => (
                <div key={s.sellerId || s.sellerName} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14, padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                    <div>
                      <div style={{ fontWeight: 900, fontSize: 15, color: "#0F172A" }}>{s.sellerName}</div>
                      <div style={{ fontSize: 11.5, color: "#64748B", fontWeight: 700 }}>{s.departmentLabel}</div>
                    </div>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12, fontWeight: 800 }}>
                      <span>Issued: {s.issuedQty}</span>
                      <span style={{ color: "#EA580C" }}>Sold: {s.soldQty}</span>
                      <span style={{ color: "#059669" }}>Remaining: {s.remainingQty}</span>
                      <span style={{ color: "#0F172A" }}>Revenue: {formatNaira(s.totalRevenueNaira)}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11.5, color: "#475569", marginBottom: 10 }}>
                    <span>Cash: <strong>{formatNaira(s.cashRevenueNaira)}</strong></span>
                    <span>POS/Transfer: <strong>{formatNaira(s.posTransferRevenueNaira)}</strong></span>
                    <span>Paystack: <strong>{formatNaira(s.paystackRevenueNaira)}</strong></span>
                    <span>Orders: <strong>{s.ordersCount}</strong></span>
                  </div>
                  {Array.isArray(s.items) && s.items.length > 0 && (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                        <thead>
                          <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", textAlign: "left", color: "#64748B" }}>
                            <th style={{ padding: "8px 10px" }}>Item</th>
                            <th style={{ padding: "8px 10px" }}>Issued</th>
                            <th style={{ padding: "8px 10px" }}>Sold</th>
                            <th style={{ padding: "8px 10px" }}>Remaining</th>
                            <th style={{ padding: "8px 10px" }}>Selling Price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {s.items.map((it: any) => (
                            <tr key={it._id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                              <td style={{ padding: "8px 10px", fontWeight: 700 }}>{it.itemName}</td>
                              <td style={{ padding: "8px 10px" }}>{it.quantityIssued} {it.unit}</td>
                              <td style={{ padding: "8px 10px", color: "#EA580C", fontWeight: 800 }}>{it.quantitySold}</td>
                              <td style={{ padding: "8px 10px", color: it.quantityRemaining <= 0 ? "#DC2626" : "#059669", fontWeight: 900 }}>
                                {it.quantityRemaining} {it.unit}
                              </td>
                              <td style={{ padding: "8px 10px" }}>{formatNaira(it.sellingPriceNaira || it.unitValueNaira)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
          </div>

          <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #E2E8F0", overflowX: "auto" }}>
            <div style={{ padding: "12px 14px", fontWeight: 900, fontSize: 14, borderBottom: "1px solid #E2E8F0" }}>
              Recent Seller Sales Records ({(salesReport?.recentOrders || []).length})
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", textAlign: "left", color: "#475569", fontSize: 11, textTransform: "uppercase" }}>
                  <th style={th}>Date</th>
                  <th style={th}>Seller</th>
                  <th style={th}>Customer / Type</th>
                  <th style={th}>Items</th>
                  <th style={th}>Payment</th>
                  <th style={th}>Amount</th>
                  <th style={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {(salesReport?.recentOrders || []).length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 28, textAlign: "center", color: "#94A3B8" }}>No seller sales recorded yet.</td></tr>
                ) : (
                  (salesReport?.recentOrders || []).map((o: any) => (
                    <tr key={o._id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                      <td style={td}>{o.createdAt ? new Date(o.createdAt).toLocaleString() : "—"}</td>
                      <td style={{ ...td, fontWeight: 800 }}>{o.orderDetails?.sellerName || "Seller"}</td>
                      <td style={td}>
                        <div>{o.orderDetails?.customerName || "Walk-in Customer"}</div>
                        <div style={{ fontSize: 10.5, color: "#64748B", textTransform: "uppercase" }}>
                          {o.orderDetails?.saleType === "end_of_day" ? "End-of-Day Record" : o.orderDetails?.recordedBySeller ? "Walk-in Sale" : "Online Order"}
                        </div>
                      </td>
                      <td style={td}>
                        {(o.items || []).map((i: any) => `${i.name} ×${i.quantity}`).join(", ")}
                      </td>
                      <td style={{ ...td, textTransform: "uppercase", fontWeight: 800 }}>
                        {o.paymentMethod === "pos" ? "POS / Transfer" : o.paymentMethod || "Cash"}
                      </td>
                      <td style={{ ...td, fontWeight: 900, color: "#059669" }}>{formatNaira(o.totalAmount)}</td>
                      <td style={td}>
                        <span style={{
                          padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 800,
                          background: o.paymentStatus === "paid" ? "#ECFDF5" : "#FEF3C7",
                          color: o.paymentStatus === "paid" ? "#059669" : "#92400E",
                        }}>
                          {String(o.paymentStatus || o.status || "pending").toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Manage / Create / Edit Stores Modal */}
      {showStoreModal && (
        <div style={modalBackdrop} onClick={() => setShowStoreModal(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...modalCard, maxWidth: 520, maxHeight: "88vh", overflowY: "auto" }}>
            <div style={modalHead}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>
                {editingStore ? `Edit Store: ${editingStore.name}` : "Manage & Create Inventory Stores"}
              </h3>
              <button type="button" onClick={() => setShowStoreModal(false)} style={iconClose}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveStore} style={{ display: "grid", gap: 10, marginBottom: 16 }}>
              <div>
                <label style={labelStyle}>Store Name *</label>
                <input
                  required
                  value={storeNameInput}
                  onChange={(e) => setStoreNameInput(e.target.value)}
                  placeholder="e.g. Store 3: VIP Bar / Pool Store"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Description (optional)</label>
                <input
                  value={storeDescInput}
                  onChange={(e) => setStoreDescInput(e.target.value)}
                  placeholder="What items are kept in this store?"
                  style={inputStyle}
                />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {editingStore && (
                  <button
                    type="button"
                    onClick={() => { setEditingStore(null); setStoreNameInput(""); setStoreDescInput(""); }}
                    style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid #CBD5E1", background: "#fff", fontWeight: 700, cursor: "pointer" }}
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  style={{ flex: 1, padding: "10px 16px", borderRadius: 10, border: "none", background: "#2563EB", color: "#fff", fontWeight: 800, cursor: "pointer" }}
                >
                  {busy ? "Saving..." : editingStore ? "Save Store Changes" : "+ Create New Store"}
                </button>
              </div>
            </form>

            <div style={{ display: "grid", gap: 8 }}>
              {stores.map((st) => (
                <div key={st._id || st.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 10, background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{st.name}</div>
                    <div style={{ fontSize: 11, color: "#64748B" }}>{st.description || st.key}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStore(st);
                        setStoreNameInput(st.name || "");
                        setStoreDescInput(st.description || "");
                      }}
                      style={{ padding: "5px 10px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#fff", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                    >
                      Edit
                    </button>
                    {st.key !== "store_1" && st.key !== "store_2" && (
                      <button
                        type="button"
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await apiRequest(`/api/inventory/stores/${st._id}`, { method: "DELETE" });
                            flash("Store deleted");
                            await loadAll(true);
                          } catch (err: any) {
                            flash(err?.message || "Delete failed", "error");
                          } finally {
                            setBusy(false);
                          }
                        }}
                        style={{ padding: "5px 10px", borderRadius: 8, border: "none", background: "#FEE2E2", color: "#DC2626", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Upload Modal (20+ items paste / table / CSV) */}
      {showBulkModal && (
        <div style={modalBackdrop}>
          <form onSubmit={handleBulkSubmit} style={{ ...modalCard, maxWidth: 720, maxHeight: "90vh", overflowY: "auto" }}>
            <div style={modalHead}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>
                Bulk Upload Inventory Items (20+ at once)
              </h3>
              <button type="button" onClick={() => setShowBulkModal(false)} style={iconClose}><X size={18} /></button>
            </div>
            <p style={{ fontSize: 12, color: "#64748B", marginTop: 0 }}>
              Upload a full list of item names now — you can leave Quantity &amp; Supply Cost blank and edit them anytime later.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <div>
                <label style={labelStyle}>Store</label>
                <select
                  value={bulkStore}
                  onChange={(e) => {
                    setBulkStore(e.target.value);
                    setBulkCategory("");
                  }}
                  style={inputStyle}
                >
                  {stores.map((st) => (
                    <option key={st.key} value={st.key}>{st.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Category (for selected store)</label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">-- Select Created Category --</option>
                  {categories
                    .filter((c) => (c.storeId || "store_1") === bulkStore)
                    .map((c) => (
                      <option key={c._id} value={c.name}>{c.name}</option>
                    ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Default Unit</label>
                <select value={bulkUnit} onChange={(e) => setBulkUnit(e.target.value)} style={inputStyle}>
                  {UNIT_TYPES.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 14, marginBottom: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button type="button" onClick={() => setBulkMode("paste")} style={pillStyle(bulkMode === "paste")}>
                Paste List (Quick)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (bulkText.trim()) {
                    const parsed = parseBulkLines(bulkText, bulkUnit);
                    if (parsed.length > 0) setBulkRows(parsed);
                  }
                  setBulkMode("table");
                }}
                style={pillStyle(bulkMode === "table")}
              >
                Bulk Table Rows ({bulkRows.length})
              </button>
              <label style={{ ...btnSecondary, padding: "6px 12px", fontSize: 12, cursor: "pointer" }}>
                <Upload size={13} /> Import CSV
                <input type="file" accept=".csv,.txt" onChange={handleBulkCsvFile} style={{ display: "none" }} />
              </label>
            </div>

            {bulkMode === "paste" ? (
              <div>
                <label style={labelStyle}>
                  One item per line (just name, OR &quot;Name, Qty, Supply Cost ₦&quot;)
                </label>
                <textarea
                  rows={10}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"Coca-Cola 50cl\nFanta 50cl, 20, 48000\nSprite 50cl, 15, 36000\nEva Water 75cl\nMaltina Can"}
                  style={{ ...inputStyle, fontFamily: "monospace", fontSize: 12.5 }}
                />
                <div style={{ fontSize: 11.5, color: "#2563EB", fontWeight: 700, marginTop: 6 }}>
                  Detected {parseBulkLines(bulkText, bulkUnit).length} items ready to upload
                </div>
              </div>
            ) : (
              <div>
                <div style={{ maxHeight: 300, overflowY: "auto", border: "1px solid #E2E8F0", borderRadius: 10 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0" }}>
                        <th style={{ padding: 8, textAlign: "left" }}>Item Name *</th>
                        <th style={{ padding: 8, width: 90 }}>Qty</th>
                        <th style={{ padding: 8, width: 100 }}>Unit</th>
                        <th style={{ padding: 8, width: 120 }}>Cost (₦)</th>
                        <th style={{ padding: 8, width: 40 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkRows.map((row, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid #F1F5F9" }}>
                          <td style={{ padding: 4 }}>
                            <input
                              value={row.name}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], name: e.target.value };
                                setBulkRows(next);
                              }}
                              placeholder={`Item #${idx + 1}`}
                              style={{ ...inputStyle, padding: "6px 8px", fontSize: 12 }}
                            />
                          </td>
                          <td style={{ padding: 4 }}>
                            <input
                              type="number"
                              value={row.quantitySupplied}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], quantitySupplied: e.target.value };
                                setBulkRows(next);
                              }}
                              placeholder="0"
                              style={{ ...inputStyle, padding: "6px 8px", fontSize: 12 }}
                            />
                          </td>
                          <td style={{ padding: 4 }}>
                            <select
                              value={row.unit}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], unit: e.target.value };
                                setBulkRows(next);
                              }}
                              style={{ ...inputStyle, padding: "6px 6px", fontSize: 12 }}
                            >
                              {UNIT_TYPES.map((u) => <option key={u} value={u}>{u}</option>)}
                            </select>
                          </td>
                          <td style={{ padding: 4 }}>
                            <input
                              type="number"
                              value={row.totalSupplyCostNaira}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], totalSupplyCostNaira: e.target.value };
                                setBulkRows(next);
                              }}
                              placeholder="0"
                              style={{ ...inputStyle, padding: "6px 8px", fontSize: 12 }}
                            />
                          </td>
                          <td style={{ padding: 4, textAlign: "center" }}>
                            <button
                              type="button"
                              onClick={() => setBulkRows(bulkRows.filter((_, i) => i !== idx))}
                              style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer" }}
                            >
                              <X size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkRows([
                        ...bulkRows,
                        ...Array.from({ length: 5 }, () => ({
                          name: "",
                          quantitySupplied: "",
                          unit: bulkUnit,
                          totalSupplyCostNaira: "",
                        })),
                      ])
                    }
                    style={{ ...btnSecondary, padding: "6px 10px", fontSize: 12 }}
                  >
                    + Add 5 Rows
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkRows([
                        ...bulkRows,
                        ...Array.from({ length: 20 }, () => ({
                          name: "",
                          quantitySupplied: "",
                          unit: bulkUnit,
                          totalSupplyCostNaira: "",
                        })),
                      ])
                    }
                    style={{ ...btnSecondary, padding: "6px 10px", fontSize: 12 }}
                  >
                    + Add 20 Rows
                  </button>
                </div>
              </div>
            )}

            <button disabled={busy} type="submit" style={{ ...btnPrimary, width: "100%", justifyContent: "center", marginTop: 16 }}>
              {busy ? "Uploading Items..." : "Upload All Items to Store"}
            </button>
          </form>
        </div>
      )}

      {/* Create / Edit / Delete Category Modal */}
      {showCatModal && (
        <div style={modalBackdrop} onClick={() => { setShowCatModal(false); setEditingCat(null); }}>
          <form style={{ ...modalCard, maxWidth: 500, maxHeight: "88vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveCategory}>
            <div style={modalHead}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900 }}>
                {editingCat ? `Edit Category: ${editingCat.name}` : "Manage Store Categories"}
              </h3>
              <button type="button" onClick={() => { setShowCatModal(false); setEditingCat(null); }} style={iconClose}><X size={18} /></button>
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
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              {editingCat && (
                <button
                  type="button"
                  onClick={() => { setEditingCat(null); setNewCatName(""); }}
                  style={{ ...btnSecondary, flex: 1, justifyContent: "center" }}
                >
                  Cancel Edit
                </button>
              )}
              <button disabled={busy} type="submit" style={{ ...btnPrimary, flex: 2, justifyContent: "center" }}>
                {busy ? "Saving..." : editingCat ? "Save Category Changes" : "Create Category"}
              </button>
            </div>

            <div style={{ marginTop: 18, borderTop: "1px solid #E2E8F0", paddingTop: 12 }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "#64748B", textTransform: "uppercase", marginBottom: 8 }}>
                Existing Categories in {newCatStore === "store_2" ? "Store 2" : "Store 1"}
              </div>
              <div style={{ display: "grid", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                {categories.filter((c) => (c.storeId || "store_1") === newCatStore).length === 0 ? (
                  <div style={{ fontSize: 12, color: "#94A3B8" }}>No categories in this store yet.</div>
                ) : (
                  categories
                    .filter((c) => (c.storeId || "store_1") === newCatStore)
                    .map((c) => (
                      <div key={c._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", borderRadius: 10, background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "#0F172A" }}>
                          {c.icon ? `${c.icon} ` : ""}{c.name}
                        </span>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(c);
                              setNewCatName(c.name);
                              setNewCatStore((c.storeId === "store_2" ? "store_2" : "store_1") as StoreId);
                            }}
                            style={{ ...miniBtn, background: "#EFF6FF", color: "#2563EB" }}
                          >
                            <Edit3 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `cat-${c._id}`}
                            onClick={() => handleDeleteCategory(c)}
                            style={{
                              ...miniBtn,
                              background: confirmDeleteId === `cat-${c._id}` ? "#DC2626" : "#FEF2F2",
                              color: confirmDeleteId === `cat-${c._id}` ? "#fff" : "#DC2626",
                            }}
                          >
                            <Trash2 size={12} />{" "}
                            {busyId === `cat-${c._id}` ? "Deleting..." : confirmDeleteId === `cat-${c._id}` ? "Confirm?" : "Delete"}
                          </button>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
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
