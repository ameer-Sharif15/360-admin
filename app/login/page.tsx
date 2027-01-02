"use client";

import React, { useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { apiRequest } from "../../lib/api";
import { uiToast } from "../../components/ConfirmDialogHost";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  // Forgot Password (Resend OTP) Modal State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "otp" | "password">("email");
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState("");

  const handleOpenForgot = () => {
    setResetEmail(email);
    setResetOtp("");
    setResetNewPassword("");
    setResetConfirmPassword("");
    setForgotStep("email");
    setForgotError("");
    setForgotSuccess("");
    setShowForgotModal(true);
  };

  const handleRequestResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotSuccess("");
    if (!resetEmail.trim()) {
      setForgotError("Please enter your account email address.");
      return;
    }
    setForgotLoading(true);
    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      setForgotSuccess(
        res?.message || `A 6-digit verification code has been sent to ${resetEmail.trim()}.`
      );
      setForgotStep("otp");
    } catch (err: any) {
      setForgotError(err.message || "Failed to send verification code.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleVerifyResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotSuccess("");
    if (resetOtp.trim().length !== 6) {
      setForgotError("Please enter the 6-digit code sent to your email.");
      return;
    }
    setForgotLoading(true);
    try {
      await apiRequest("/api/auth/verify-reset-otp", {
        method: "POST",
        body: JSON.stringify({ email: resetEmail.trim(), otp: resetOtp.trim() }),
      });
      setForgotSuccess("Code verified! Enter your new password below.");
      setForgotStep("password");
    } catch (err: any) {
      setForgotError(err.message || "Invalid or expired verification code.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotSuccess("");
    if (resetNewPassword.length < 6) {
      setForgotError("Password must be at least 6 characters.");
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setForgotError("Passwords do not match.");
      return;
    }
    setForgotLoading(true);
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: resetEmail.trim(),
          otp: resetOtp.trim(),
          newPassword: resetNewPassword,
        }),
      });
      setEmail(resetEmail.trim());
      setShowForgotModal(false);
      setError("");
      uiToast("Password reset successfully! You can now sign in with your new password.", "success");
    } catch (err: any) {
      setForgotError(err.message || "Failed to reset password.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #1E1E1E 0%, #2D2D2D 100%)",
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          background: "#fff",
          padding: "48px",
          borderRadius: "24px",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
          width: "100%",
          maxWidth: "420px",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <h1
            style={{
              margin: "0 0 8px",
              fontSize: "28px",
              fontWeight: "700",
              color: "#1E1E1E",
            }}
          >
            360 Live Admin
          </h1>
          <p
            style={{
              margin: 0,
              color: "#666",
              fontSize: "14px",
            }}
          >
            Sign in to access the dashboard
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: "12px 16px",
              background: "#FEE2E2",
              color: "#DC2626",
              borderRadius: "12px",
              marginBottom: "24px",
              fontSize: "14px",
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "20px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "8px",
                fontSize: "14px",
                fontWeight: "600",
                color: "#1E1E1E",
              }}
            >
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="admin@360degreeglobalestate.org"
              style={{
                width: "100%",
                padding: "14px 16px",
                border: "2px solid #E5E5E5",
                borderRadius: "12px",
                fontSize: "15px",
                outline: "none",
                transition: "border-color 0.2s",
                boxSizing: "border-box",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#FF7F50")}
              onBlur={(e) => (e.target.style.borderColor = "#E5E5E5")}
            />
          </div>

          <div style={{ marginBottom: "18px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "8px",
              }}
            >
              <label
                style={{
                  fontSize: "14px",
                  fontWeight: "600",
                  color: "#1E1E1E",
                }}
              >
                Password
              </label>
              <button
                type="button"
                onClick={handleOpenForgot}
                style={{
                  background: "none",
                  border: "none",
                  color: "#FF7F50",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Forgot password?
              </button>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Enter your password"
              style={{
                width: "100%",
                padding: "14px 16px",
                border: "2px solid #E5E5E5",
                borderRadius: "12px",
                fontSize: "15px",
                outline: "none",
                transition: "border-color 0.2s",
                boxSizing: "border-box",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#FF7F50")}
              onBlur={(e) => (e.target.style.borderColor = "#E5E5E5")}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "16px",
              background: loading ? "#CCC" : "#FF7F50",
              color: "#fff",
              border: "none",
              borderRadius: "12px",
              fontSize: "16px",
              fontWeight: "600",
              cursor: loading ? "not-allowed" : "pointer",
              transition: "all 0.2s",
            }}
            onMouseOver={(e) => {
              if (!loading) e.currentTarget.style.background = "#FF6A3D";
            }}
            onMouseOut={(e) => {
              if (!loading) e.currentTarget.style.background = "#FF7F50";
            }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p
          style={{
            marginTop: "24px",
            textAlign: "center",
            fontSize: "12px",
            color: "#999",
          }}
        >
          Authorized personnel only
        </p>
      </div>

      {/* ── Forgot Password (Resend OTP) Modal ── */}
      {showForgotModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 20,
              padding: "32px 28px",
              width: "100%",
              maxWidth: 420,
              boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#0F172A" }}>
                Reset Admin Password
              </h2>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                style={{ background: "none", border: "none", fontSize: 20, color: "#94A3B8", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            {forgotError && (
              <div style={{ padding: "10px 14px", background: "#FEE2E2", color: "#B91C1C", borderRadius: 10, marginBottom: 14, fontSize: 13 }}>
                {forgotError}
              </div>
            )}
            {forgotSuccess && (
              <div style={{ padding: "10px 14px", background: "#DCFCE7", color: "#15803D", borderRadius: 10, marginBottom: 14, fontSize: 13 }}>
                {forgotSuccess}
              </div>
            )}

            {forgotStep === "email" && (
              <form onSubmit={handleRequestResetOtp}>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, color: "#64748B", lineHeight: 1.5 }}>
                  Enter your account email and we&apos;ll send a 6-digit verification code from{" "}
                  <strong>support@360degreeglobalestate.org</strong>.
                </p>
                <input
                  type="email"
                  required
                  placeholder="Enter your email address"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border: "1.5px solid #CBD5E1",
                    borderRadius: 10,
                    fontSize: 14,
                    marginBottom: 16,
                    boxSizing: "border-box",
                  }}
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  style={{
                    width: "100%",
                    padding: "13px",
                    background: forgotLoading ? "#CBD5E1" : "#FF7F50",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontSize: 14.5,
                    fontWeight: 700,
                    cursor: forgotLoading ? "not-allowed" : "pointer",
                  }}
                >
                  {forgotLoading ? "Sending Code..." : "Send Verification Code"}
                </button>
              </form>
            )}

            {forgotStep === "otp" && (
              <form onSubmit={handleVerifyResetOtp}>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, color: "#64748B", lineHeight: 1.5 }}>
                  Enter the 6-digit code sent to <strong>{resetEmail}</strong>:
                </p>
                <input
                  type="text"
                  maxLength={6}
                  required
                  placeholder="6-digit code"
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border: "1.5px solid #CBD5E1",
                    borderRadius: 10,
                    fontSize: 20,
                    fontWeight: 800,
                    letterSpacing: 6,
                    textAlign: "center",
                    marginBottom: 16,
                    boxSizing: "border-box",
                  }}
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  style={{
                    width: "100%",
                    padding: "13px",
                    background: forgotLoading ? "#CBD5E1" : "#FF7F50",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontSize: 14.5,
                    fontWeight: 700,
                    cursor: forgotLoading ? "not-allowed" : "pointer",
                  }}
                >
                  {forgotLoading ? "Verifying..." : "Verify Code"}
                </button>
              </form>
            )}

            {forgotStep === "password" && (
              <form onSubmit={handleCompletePasswordReset}>
                <input
                  type="password"
                  required
                  placeholder="New password (min 6 chars)"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border: "1.5px solid #CBD5E1",
                    borderRadius: 10,
                    fontSize: 14,
                    marginBottom: 12,
                    boxSizing: "border-box",
                  }}
                />
                <input
                  type="password"
                  required
                  placeholder="Confirm new password"
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border: "1.5px solid #CBD5E1",
                    borderRadius: 10,
                    fontSize: 14,
                    marginBottom: 16,
                    boxSizing: "border-box",
                  }}
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  style={{
                    width: "100%",
                    padding: "13px",
                    background: forgotLoading ? "#CBD5E1" : "#059669",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontSize: 14.5,
                    fontWeight: 700,
                    cursor: forgotLoading ? "not-allowed" : "pointer",
                  }}
                >
                  {forgotLoading ? "Resetting Password..." : "Update Password"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
