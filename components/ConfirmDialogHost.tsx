"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";
type ToastItem = { id: number; message: string; type: ToastType };

let pushToast: ((item: Omit<ToastItem, "id">) => void) | null = null;

export function uiToast(message: string, type: ToastType = "info") {
  if (pushToast) {
    pushToast({ message, type });
  }
}

type DialogRequest =
  | {
      kind: "confirm";
      title: string;
      message: string;
      confirmLabel: string;
      resolve: (val: boolean) => void;
    }
  | {
      kind: "prompt";
      title: string;
      message: string;
      defaultValue: string;
      confirmLabel: string;
      resolve: (val: string | null) => void;
    };

let pushDialog: ((req: DialogRequest) => void) | null = null;

export function uiConfirm(
  message: string,
  title = "Confirm Action",
  confirmLabel = "Confirm"
): Promise<boolean> {
  return new Promise((resolve) => {
    if (pushDialog) {
      pushDialog({ kind: "confirm", title, message, confirmLabel, resolve });
    } else {
      resolve(true);
    }
  });
}

export function uiPrompt(
  message: string,
  defaultValue = "",
  title = "Enter Details",
  confirmLabel = "Submit"
): Promise<string | null> {
  return new Promise((resolve) => {
    if (pushDialog) {
      pushDialog({ kind: "prompt", title, message, defaultValue, confirmLabel, resolve });
    } else {
      resolve(defaultValue);
    }
  });
}

export default function ConfirmDialogHost() {
  const [req, setReq] = useState<DialogRequest | null>(null);
  const [inputVal, setInputVal] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    pushDialog = (next) => {
      setInputVal(next.kind === "prompt" ? next.defaultValue : "");
      setReq(next);
    };
    pushToast = (item) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { ...item, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    };
    return () => {
      pushDialog = null;
      pushToast = null;
    };
  }, []);

  const toastPortal = toasts.length > 0 ? (
    <div
      style={{
        position: "fixed",
        top: 20,
        right: 20,
        zIndex: 10000,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        maxWidth: 380,
      }}
    >
      {toasts.map((t) => {
        const bg = t.type === "error" ? "#FEF2F2" : t.type === "success" ? "#ECFDF5" : "#EFF6FF";
        const border = t.type === "error" ? "#FECACA" : t.type === "success" ? "#A7F3D0" : "#BFDBFE";
        const color = t.type === "error" ? "#B91C1C" : t.type === "success" ? "#047857" : "#1D4ED8";
        return (
          <div
            key={t.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: bg,
              border: `1px solid ${border}`,
              color,
              padding: "12px 14px",
              borderRadius: 12,
              boxShadow: "0 10px 30px rgba(0,0,0,0.12)",
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {t.type === "error" ? (
              <AlertTriangle size={16} />
            ) : t.type === "success" ? (
              <CheckCircle2 size={16} />
            ) : (
              <Info size={16} />
            )}
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              style={{ border: "none", background: "transparent", color, cursor: "pointer", padding: 2 }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  ) : null;

  if (!req) return toastPortal;

  const isDestructive = /delete|remove|reject|permanently|cancel/i.test(
    `${req.title} ${req.message} ${req.confirmLabel}`
  );

  const handleCancel = () => {
    const current = req;
    setReq(null);
    if (current.kind === "confirm") current.resolve(false);
    else current.resolve(null);
  };

  const handleAccept = () => {
    const current = req;
    setReq(null);
    if (current.kind === "confirm") current.resolve(true);
    else current.resolve(inputVal);
  };

  return (
    <>
      {toastPortal}
      <div
        onClick={handleCancel}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(15, 23, 42, 0.62)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 440,
          background: "#FFFFFF",
          borderRadius: 18,
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.28)",
          border: "1px solid #E2E8F0",
          padding: 22,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: isDestructive ? "#FEF2F2" : "#EFF6FF",
                color: isDestructive ? "#DC2626" : "#2563EB",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={19} />
            </div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: "#0F172A" }}>
              {req.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            style={{
              border: "none",
              background: "#F1F5F9",
              borderRadius: 8,
              padding: 6,
              cursor: "pointer",
              color: "#475569",
              display: "flex",
              alignItems: "center",
            }}
          >
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: "#334155", whiteSpace: "pre-line" }}>
          {req.message}
        </p>

        {req.kind === "prompt" && (
          <input
            autoFocus
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAccept();
              if (e.key === "Escape") handleCancel();
            }}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 12px",
              borderRadius: 10,
              border: "1.5px solid #CBD5E1",
              fontSize: 13.5,
              color: "#0F172A",
              outline: "none",
            }}
          />
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
          <button
            type="button"
            onClick={handleCancel}
            style={{
              padding: "9px 16px",
              borderRadius: 10,
              border: "1px solid #CBD5E1",
              background: "#FFFFFF",
              color: "#334155",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAccept}
            style={{
              padding: "9px 18px",
              borderRadius: 10,
              border: "none",
              background: isDestructive ? "#DC2626" : "#2563EB",
              color: "#FFFFFF",
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
              boxShadow: isDestructive
                ? "0 4px 12px rgba(220,38,38,0.28)"
                : "0 4px 12px rgba(37,99,235,0.28)",
            }}
          >
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </div>
    </>
  );
}
