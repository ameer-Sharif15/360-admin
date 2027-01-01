"use client";
import { uiConfirm } from "../../components/ConfirmDialogHost";

import React, { useEffect, useMemo, useState } from "react";
import { getClients, ID, Query, type Models } from "../../lib/appwrite";

import { uploadToCloudinary } from "../../lib/cloudinary";
import LoaderButton from "../../components/LoaderButton";

type MinimartItem = {
  $id: string;
  name: string;
  price: number;
  category: string;
  stock?: number;
  available: boolean;
  image?: string;
  description?: string;
  sellerId?: string;
};

const COLLECTION_KEY = "MINI_MART_ITEMS";

export default function MinimartPage() {
  const [items, setItems] = useState<MinimartItem[]>([]);
  const [sellers, setSellers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<MinimartItem>>({
    available: true,
    price: 0,
    stock: 0,
    image: "",
    sellerId: "",
  });
  const [file, setFile] = useState<File | null>(null);

  const clientBundle = useMemo(() => {
    try {
      return getClients();
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  const fetchItems = async () => {
    if (!clientBundle) return;
    setLoading(true);
    try {
      const res = await clientBundle.databases.listDocuments<
        MinimartItem & Models.Document
      >(clientBundle.databaseId, clientBundle.COLLECTIONS[COLLECTION_KEY], [
        Query.orderAsc("name"),
      ]);
      setItems(res.documents);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSellers = async () => {
    if (!clientBundle) return;
    try {
      const res = await clientBundle.databases.listDocuments(
        clientBundle.databaseId,
        "users",
        [Query.equal("role", "support")],
      );
      setSellers(res.documents);
    } catch (e: any) {
      console.error("Failed to fetch sellers:", e.message);
    }
  };

  useEffect(() => {
    fetchItems();
    fetchSellers();
  }, [clientBundle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientBundle) return;
    setSubmitting(true);
    setError(null);
    try {
      const { databases, databaseId, COLLECTIONS } = clientBundle;

      let imageUrl = form.image || "";
      if (file) {
        imageUrl = await uploadToCloudinary(file, "minimart");
      }

      const data = {
        name: form.name,
        price: Number(form.price) || 0,
        category: form.category || "General",
        stock: Number(form.stock) || 0,
        available: form.available ?? true,
        image: imageUrl,
        imageUrl: imageUrl,
        description: form.description || `${form.name || "Item"} in Mini-mart`,
        sellerId: form.sellerId || undefined,
      };

      if (editingId) {
        await databases.updateDocument(
          databaseId,
          COLLECTIONS[COLLECTION_KEY],
          editingId,
          data,
        );
      } else {
        await databases.createDocument(
          databaseId,
          COLLECTIONS[COLLECTION_KEY],
          ID.unique(),
          data,
        );
      }

      resetForm();
      await fetchItems();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ available: true, price: 0, stock: 0, image: "", sellerId: "" });
    setFile(null);
  };

  const handleEdit = (item: MinimartItem) => {
    setEditingId(item.$id);
    const resolvedImage = item.image || (item as any).imageUrl || "";
    setForm({
      ...item,
      image: resolvedImage,
    });
    setShowForm(true);
  };

  const handleRemoveImage = () => {
    setForm((f) => ({ ...f, image: "" }));
  };

  const handleDelete = async (id: string) => {
    if (!await uiConfirm("Are you sure you want to delete this item?")) return;
    if (!clientBundle) return;
    setDeletingId(id);
    setError(null);
    try {
      const { databases, databaseId, COLLECTIONS } = clientBundle;
      await databases.deleteDocument(
        databaseId,
        COLLECTIONS[COLLECTION_KEY],
        id,
      );
      await fetchItems();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <style>{`
        .minimart-form-grid { display: grid; gap: 16px; grid-template-columns: 1fr 1fr; }
        .minimart-name-stock-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; }
        @media(max-width: 640px) {
          .minimart-form-grid { grid-template-columns: 1fr !important; }
          .minimart-name-stock-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0 }}>Minimart Inventory</h2>
        <button
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          style={buttonStyle}
        >
          {showForm ? "Cancel" : "+ Add Item"}
        </button>
      </header>

      {error && (
        <p
          style={{
            color: "red",
            background: "#fee2e2",
            padding: 12,
            borderRadius: 8,
          }}
        >
          {error}
        </p>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} style={cardStyle}>
          <h3>{editingId ? "Edit Item" : "New Item"}</h3>
          <div className="minimart-form-grid">
            <div
              className="minimart-name-stock-grid"
              style={{ gridColumn: "span 2" }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#333",
                  }}
                >
                  Item Name
                </label>
                <input
                  placeholder="e.g. Can Coke"
                  required
                  value={form.name || ""}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#333",
                  }}
                >
                  Stock Qty
                </label>
                <input
                  placeholder="0"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) =>
                    setForm({ ...form, stock: Number(e.target.value) })
                  }
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#333",
                }}
              >
                Price (₦)
              </label>
              <input
                placeholder="0.00"
                type="number"
                required
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: Number(e.target.value) })
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#333",
                }}
              >
                Category
              </label>
              <input
                placeholder="e.g. Drinks, Snacks"
                required
                value={form.category || ""}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#333",
                }}
              >
                Assign to Seller (Optional)
              </label>
              <select
                value={form.sellerId || ""}
                onChange={(e) => setForm({ ...form, sellerId: e.target.value })}
                style={inputStyle}
              >
                <option value="">No Seller (Kitchen)</option>
                {sellers.map((seller: any) => {
                  const sellerLabel =
                    seller.displayName ||
                    seller.name ||
                    seller.username ||
                    seller.email ||
                    "Support Staff";
                  return (
                    <option key={seller.$id} value={seller.$id}>
                      {sellerLabel} {seller.username ? `(@${seller.username})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 14,
                }}
              >
                Available for Sale
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(e) =>
                    setForm({ ...form, available: e.target.checked })
                  }
                />
              </label>
            </div>

            <div style={{ gridColumn: "span 2" }}>
              <label
                style={{
                  fontSize: 13,
                  color: "#666",
                  display: "block",
                  marginBottom: 12,
                }}
              >
                Item Image
              </label>

              {form.image && (
                <div
                  style={{
                    position: "relative",
                    width: 200,
                    height: 120,
                    marginBottom: 16,
                  }}
                >
                  <img
                    src={form.image}
                    alt="Product"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: 8,
                    }}
                  />
                  <button
                    onClick={handleRemoveImage}
                    type="button"
                    style={{
                      position: "absolute",
                      top: -8,
                      right: -8,
                      background: "#EF4444",
                      color: "#fff",
                      border: "none",
                      borderRadius: "50%",
                      width: 24,
                      height: 24,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    ×
                  </button>
                </div>
              )}

              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                style={inputStyle}
              />
            </div>
          </div>
          <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
            <LoaderButton
              type="submit"
              loading={submitting}
              variant="primary"
            >
              {submitting
                ? "Processing..."
                : editingId
                  ? "Update Item"
                  : "Add to Inventory"}
            </LoaderButton>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                style={{ ...smallButtonStyle, padding: "12px 20px" }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      <div
        style={{
          display: "grid",
          gap: 20,
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
        }}
      >
        {items.map((item) => (
          <div key={item.$id} style={cardStyle}>
            {item.image && (
              <img
                src={item.image}
                alt={item.name}
                style={{
                  width: "100%",
                  height: 160,
                  objectFit: "cover",
                  borderRadius: 8,
                  marginBottom: 16,
                }}
              />
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "start",
              }}
            >
              <div>
                <h4 style={{ margin: 0, fontSize: 18 }}>{item.name}</h4>
                <p style={{ margin: "4px 0", fontSize: 13, color: "#666" }}>
                  {item.category}
                </p>
                {item.stock !== undefined && item.stock !== null && (
                  <p
                    style={{
                      margin: "4px 0",
                      fontSize: 13,
                      color: "#555",
                      fontWeight: 600,
                    }}
                  >
                    Stock: {item.stock}
                  </p>
                )}
                {item.sellerId && (
                  <p
                    style={{
                      margin: "4px 0",
                      fontSize: 12,
                      color: "#10B981",
                      fontWeight: 600,
                    }}
                  >
                    Seller:{" "}
                    {(() => {
                      const s = sellers.find((seller: any) => seller.$id === item.sellerId);
                      return s ? (s.displayName || s.name || s.username || "Assigned") : "Assigned Seller";
                    })()}
                  </p>
                )}
              </div>
              <span style={{ fontWeight: 700, fontSize: 18, color: "#ff7f50" }}>
                ₦{item.price.toLocaleString()}
              </span>
            </div>

            <div
              style={{
                marginTop: 16,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: item.available ? "#10B981" : "#EF4444",
                }}
              />
              <span style={{ fontSize: 12, color: "#666", fontWeight: 600 }}>
                {item.available ? "Available" : "Unavailable"}
              </span>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 20, alignItems: "center" }}>
              <button onClick={() => handleEdit(item)} style={smallButtonStyle}>
                Edit
              </button>
              <LoaderButton
                variant="danger"
                size="sm"
                loading={deletingId === item.$id}
                onClick={() => handleDelete(item.$id)}
              >
                {deletingId === item.$id ? "Deleting..." : "Delete"}
              </LoaderButton>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: "#fff",
  padding: 24,
  borderRadius: 16,
  boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
  display: "flex",
  flexDirection: "column",
};

const inputStyle: React.CSSProperties = {
  padding: "12px",
  borderRadius: 8,
  border: "1px solid #e5e5e5",
  fontSize: 14,
  width: "100%",
  boxSizing: "border-box",
};

const buttonStyle: React.CSSProperties = {
  padding: "12px 24px",
  borderRadius: 10,
  border: "none",
  background: "#ff7f50",
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
};

const smallButtonStyle: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 6,
  border: "none",
  background: "#f3f4f6",
  color: "#1E1E1E",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};
