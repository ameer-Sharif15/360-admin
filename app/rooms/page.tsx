"use client";
import { uiConfirm } from "../../components/ConfirmDialogHost";

import React, { useEffect, useMemo, useState } from "react";
import { getClients, ID, type Models } from "../../lib/appwrite";
import { apiRequest } from "../../lib/api";
import { uploadToCloudinary } from "../../lib/cloudinary";
import LoaderButton from "../../components/LoaderButton";

type Room = {
  $id: string;
  name: string;
  description?: string;
  price: number;
  capacity?: number;
  quantity: number; // Total physical units of this room type
  occupiedUnits?: number;
  amenities?: string[];
  images?: string[];
  branchId: string;
  available?: boolean;
};

const COLLECTION = "rooms";

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [stays, setStays] = useState<any[]>([]);
  const [stayActionId, setStayActionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Room>>({
    branchId: "",
    price: 0,
    capacity: 1,
    quantity: 1, // Added quantity default
    amenities: [],
    available: true,
    images: [],
  });
  const [files, setFiles] = useState<FileList | null>(null);

  const clientBundle = useMemo(() => {
    try {
      return getClients();
    } catch (e: any) {
      setError(e.message);
      return null;
    }
  }, []);

  const fetchRooms = async () => {
    if (!clientBundle) return;
    setLoading(true);
    setError(null);
    try {
      const res = await clientBundle.databases.listDocuments<
        Room & Models.Document
      >(clientBundle.databaseId, COLLECTION, []);
      setRooms(res.documents);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchStays = async () => {
    try {
      const res = await apiRequest("/api/rooms/stays/active");
      setStays(res?.documents || []);
    } catch (_) {}
  };

  useEffect(() => {
    fetchRooms();
    fetchStays();
  }, [clientBundle]);

  const handleAdjustUnit = async (roomId: string, delta: number) => {
    try {
      await apiRequest(`/api/rooms/${roomId}/availability`, {
        method: "PUT",
        body: JSON.stringify({ delta }),
      });
      await fetchRooms();
    } catch (e: any) {
      setError(e?.message || "Failed to update room unit count");
    }
  };

  const handleStayAction = async (orderId: string, action: "check-in" | "check-out") => {
    setStayActionId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/rooms/stays/${orderId}/${action}`, { method: "POST" });
      await Promise.all([fetchRooms(), fetchStays()]);
    } catch (e: any) {
      setError(e?.message || `Failed to ${action}`);
    } finally {
      setStayActionId(null);
    }
  };

  const formatLagosDateTime = (iso?: string) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("en-US", {
        timeZone: "Africa/Lagos",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  const handleSubmit = async () => {
    if (!clientBundle) return;
    if (!form.name || form.price === undefined) {
      setError("Name and Price are required");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let imageUrls = [...(form.images || [])];
      if (files && files.length > 0) {
        const uploads = Array.from(files).map((f) =>
          uploadToCloudinary(f, "room_images"),
        );
        const newUrls = await Promise.all(uploads);
        imageUrls = [...imageUrls, ...newUrls];
      }

      const roomData = {
        name: form.name,
        description: form.description || "",
        price: Number(form.price) || 0,
        capacity: Number(form.capacity) || 1,
        quantity: Number(form.quantity) || 1, // Added quantity to payload
        amenities: form.amenities || [],
        images: imageUrls,
        branchId: "",
        available: form.available ?? true,
      };

      if (editingId) {
        await clientBundle.databases.updateDocument(
          clientBundle.databaseId,
          COLLECTION,
          editingId,
          roomData,
        );
      } else {
        await clientBundle.databases.createDocument(
          clientBundle.databaseId,
          COLLECTION,
          ID.unique(),
          roomData,
        );
      }

      resetForm();
      await fetchRooms();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm({
      branchId: "",
      price: 0,
      capacity: 1,
      quantity: 1,
      amenities: [],
      available: true,
      images: [],
    });
    setFiles(null);
    setEditingId(null);
  };

  const handleEdit = (room: Room) => {
    setEditingId(room.$id);
    setForm({ ...room, images: room.images || [] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRemoveImage = (index: number) => {
    setForm((f) => ({
      ...f,
      images: (f.images || []).filter((_, i) => i !== index),
    }));
  };

  const handleDelete = async (id: string) => {
    if (!await uiConfirm("Are you sure you want to delete this room?")) return;
    if (!clientBundle) return;
    setDeletingId(id);
    setError(null);
    try {
      await clientBundle.databases.deleteDocument(
        clientBundle.databaseId,
        COLLECTION,
        id,
      );
      await fetchRooms();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div
        style={{
          background: "#fff",
          padding: 24,
          borderRadius: 16,
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}
      >
        <h2 style={{ marginTop: 0 }}>
          {editingId ? "Edit Room" : "Create Room"}
        </h2>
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
        <div
          style={{ display: "grid", gap: 16, gridTemplateColumns: "1fr 1fr" }}
        >
          <div>
            <label style={labelStyle}>Room Name</label>
            <input
              placeholder="Ex: Deluxe Suit"
              value={form.name || ""}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Price (₦)</label>
            <input
              type="number"
              placeholder="0"
              value={form.price ?? 0}
              onChange={(e) =>
                setForm((f) => ({ ...f, price: Number(e.target.value) }))
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Capacity (Persons)</label>
            <input
              type="number"
              placeholder="1"
              value={form.capacity ?? 1}
              onChange={(e) =>
                setForm((f) => ({ ...f, capacity: Number(e.target.value) }))
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Quantity (Total Rooms)</label>
            <input
              type="number"
              placeholder="1"
              value={form.quantity ?? 1}
              onChange={(e) =>
                setForm((f) => ({ ...f, quantity: Number(e.target.value) }))
              }
              style={inputStyle}
            />
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <label style={labelStyle}>Amenities</label>
            <input
              placeholder="Wifi, AC, TV (comma separated)"
              value={(form.amenities || []).join(", ")}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  amenities: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                }))
              }
              style={inputStyle}
            />
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <label style={labelStyle}>Description</label>
            <textarea
              placeholder="Enter room details..."
              value={form.description || ""}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              style={{ ...inputStyle, minHeight: 80 }}
            />
          </div>

          <div style={{ gridColumn: "span 2" }}>
            <label style={labelStyle}>Room Images Management</label>

            {/* Image Previews */}
            <div
              style={{
                display: "flex",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 16,
              }}
            >
              {form.images?.map((url, idx) => (
                <div
                  key={idx}
                  style={{ position: "relative", width: 100, height: 75 }}
                >
                  <img
                    src={url}
                    alt="Room"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: 8,
                    }}
                  />
                  <button
                    onClick={() => handleRemoveImage(idx)}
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
              ))}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setFiles(e.target.files)}
                style={{ ...inputStyle, flex: 1 }}
              />
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(e) =>
                    setForm({ ...form, available: e.target.checked })
                  }
                />
                Available for Booking
              </label>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 24, alignItems: "center" }}>
          <LoaderButton onClick={handleSubmit} loading={submitting} variant="primary">
            {submitting ? "Saving..." : editingId ? "Update Room" : "Save Room"}
          </LoaderButton>
          {editingId && (
            <button
              onClick={resetForm}
              style={{ ...buttonStyle, background: "#6B7280" }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gap: 16,
          gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))",
        }}
      >
        {rooms.map((room) => (
          <div
            key={room.$id}
            style={{
              background: "#fff",
              padding: 20,
              borderRadius: 16,
              boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            }}
          >
            <div style={{ display: "flex", gap: 16 }}>
              {room.images?.[0] ? (
                <img
                  src={room.images[0]}
                  alt={room.name}
                  style={{
                    width: 100,
                    height: 75,
                    objectFit: "cover",
                    borderRadius: 8,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 100,
                    height: 75,
                    background: "#f3f3f3",
                    borderRadius: 8,
                  }}
                />
              )}
              <div style={{ flex: 1 }}>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <h4 style={{ margin: 0 }}>{room.name}</h4>
                  <span
                    style={{ fontSize: 16, fontWeight: 700, color: "#ff7f50" }}
                  >
                    ₦{(Number(room.price) || 0).toLocaleString()}
                  </span>
                </div>
                <p style={{ margin: "4px 0", fontSize: 12, color: "#666" }}>
                  Capacity: {room.capacity} | Units: <strong>{room.occupiedUnits || 0} / {room.quantity || 1} Occupied</strong>{" "}
                  <span
                    style={{
                      marginLeft: 6,
                      padding: "2px 8px",
                      borderRadius: 999,
                      fontSize: 10.5,
                      fontWeight: 800,
                      background: room.available === false ? "#FEE2E2" : "#DCFCE7",
                      color: room.available === false ? "#B91C1C" : "#15803D",
                    }}
                  >
                    {room.available === false ? "OCCUPIED" : "AVAILABLE"}
                  </span>
                </p>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 4,
                    marginTop: 4,
                  }}
                >
                  {room.amenities?.slice(0, 3).map((a) => (
                    <span
                      key={a}
                      style={{
                        fontSize: 10,
                        background: "#f3f4f6",
                        padding: "2px 6px",
                        borderRadius: 4,
                      }}
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, alignItems: "center", flexWrap: "wrap" }}>
              <button onClick={() => handleEdit(room)} style={smallButtonStyle}>
                Edit
              </button>
              <button
                onClick={() => handleAdjustUnit(room.$id, 1)}
                disabled={(room.occupiedUnits || 0) >= (room.quantity || 1)}
                style={{ ...smallButtonStyle, background: "#FEF2F2", color: "#DC2626" }}
              >
                +1 Check-In
              </button>
              <button
                onClick={() => handleAdjustUnit(room.$id, -1)}
                disabled={(room.occupiedUnits || 0) <= 0}
                style={{ ...smallButtonStyle, background: "#ECFDF5", color: "#059669" }}
              >
                -1 Check-Out
              </button>
              <LoaderButton
                variant="danger"
                size="sm"
                loading={deletingId === room.$id}
                onClick={() => handleDelete(room.$id)}
              >
                {deletingId === room.$id ? "Deleting..." : "Delete"}
              </LoaderButton>
            </div>
          </div>
        ))}
        {rooms.length === 0 && !loading && <p>No rooms found.</p>}
      </div>

      {/* Reception Guest Check-In / Check-Out Panel */}
      <div
        style={{
          marginTop: 28,
          background: "#fff",
          padding: 24,
          borderRadius: 16,
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}
      >
        <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 800 }}>
          Reception Check-In &amp; Check-Out Desk ({stays.length})
        </h3>
        <p style={{ margin: "0 0 16px", fontSize: 12.5, color: "#64748B" }}>
          Record exact guest check-in and check-out times. Checking out automatically frees 1 room unit.
        </p>

        {stays.length === 0 ? (
          <p style={{ fontSize: 13, color: "#94A3B8" }}>No room bookings found.</p>
        ) : (
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
            {stays.slice(0, 20).map((stay: any) => {
              const sid = stay.$id || stay._id;
              const guestName = stay.user?.displayName || stay.user?.username || stay.orderDetails?.customerName || "Guest";
              const roomName = stay.items?.[0]?.name || stay.orderDetails?.roomName || "Room";
              const isCheckedIn = stay.roomStatus === "checked_in";
              const isCheckedOut = stay.roomStatus === "checked_out" || stay.status === "completed";

              return (
                <div
                  key={sid}
                  style={{
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    padding: 14,
                    background: "#F8FAFC",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 14, color: "#0F172A" }}>{guestName}</strong>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: isCheckedOut ? "#E2E8F0" : isCheckedIn ? "#DBEAFE" : "#FEF3C7",
                        color: isCheckedOut ? "#475569" : isCheckedIn ? "#1D4ED8" : "#B45309",
                      }}
                    >
                      {isCheckedOut ? "CHECKED OUT" : isCheckedIn ? "CHECKED IN" : "RESERVED"}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: "#FF7F50" }}>
                    {roomName} • ₦{Number(stay.totalAmount || 0).toLocaleString()}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#475569" }}>
                    <div><strong>Check-In:</strong> {formatLagosDateTime(stay.checkedInAt)}</div>
                    <div><strong>Check-Out:</strong> {formatLagosDateTime(stay.checkedOutAt)}</div>
                  </div>
                  {!isCheckedOut && (
                    <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                      {!isCheckedIn && (
                        <button
                          type="button"
                          disabled={stayActionId === sid}
                          onClick={() => handleStayAction(sid, "check-in")}
                          style={{ ...smallButtonStyle, flex: 1, background: "#2563EB", color: "#fff" }}
                        >
                          {stayActionId === sid ? "..." : "Check In"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={stayActionId === sid}
                        onClick={() => handleStayAction(sid, "check-out")}
                        style={{ ...smallButtonStyle, flex: 1, background: "#059669", color: "#fff" }}
                      >
                        {stayActionId === sid ? "..." : "Check Out & Free Room"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: "#374151",
  marginBottom: 6,
  display: "block",
};

const inputStyle: React.CSSProperties = {
  padding: "12px",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  fontSize: 14,
  width: "100%",
  boxSizing: "border-box",
  outline: "none",
  transition: "border-color 0.2s",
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
  padding: "6px 14px",
  borderRadius: 8,
  border: "none",
  background: "#f3f4f6",
  color: "#1E1E1E",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};
