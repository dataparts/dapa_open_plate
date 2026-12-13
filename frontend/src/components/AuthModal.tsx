import React, { useState, useEffect, useRef } from "react";
import { X, Mail, Lock, User as UserIcon, Loader2, AlertCircle, Info, KeyRound, CheckCircle2, ArrowLeft } from "lucide-react";
import {
  loginAccount,
  loginWithGoogle,
  getAuthConfig,
  requestEmailOtp,
  verifyEmailOtp,
  completeEmailOtpRegistration,
  ApiError,
} from "../services/api";
import { UserProfile, AuthConfigResponse } from "../types/plate";
import { BrandLogo } from "./BrandLogo";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

type RegisterStep = "email" | "code" | "password";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [registerStep, setRegisterStep] = useState<RegisterStep>("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfigResponse>({
    googleAuthEnabled: false,
    googleClientId: null,
    emailOtpEnabled: false,
  });
  const googleButtonRef = useRef<HTMLDivElement>(null);

  // Load auth config when modal opens
  useEffect(() => {
    if (isOpen) {
      getAuthConfig().then(setAuthConfig).catch(() => {});
      setErrorMessage(null);
      setInfoMessage(null);
    }
  }, [isOpen]);

  // Initialize Google Identity Services when configured
  useEffect(() => {
    if (!isOpen || !authConfig.googleAuthEnabled || !authConfig.googleClientId) {
      return;
    }

    let cancelled = false;

    const initGsi = () => {
      if (cancelled || !window.google?.accounts?.id || !authConfig.googleClientId) return;
      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (response: { credential?: string }) => {
          if (!response?.credential) {
            setErrorMessage("Google sign-in did not return an ID token.");
            return;
          }
          setIsLoading(true);
          setErrorMessage(null);
          try {
            const res = await loginWithGoogle(response.credential);
            onSuccess(res.user);
            onClose();
          } catch (err: unknown) {
            setErrorMessage(err instanceof Error ? err.message : "Google sign-in failed.");
          } finally {
            setIsLoading(false);
          }
        },
      });
      if (googleButtonRef.current) {
        googleButtonRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: 360,
        });
      }
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement | null;
      if (existingScript) {
        existingScript.addEventListener("load", initGsi);
      } else {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.onload = initGsi;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, authConfig.googleAuthEnabled, authConfig.googleClientId, onSuccess, onClose]);

  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const switchTab = (next: "login" | "register") => {
    setTab(next);
    setErrorMessage(null);
    setInfoMessage(null);
    if (next === "register") {
      setRegisterStep("email");
      setOtpCode("");
      setVerificationToken("");
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await loginAccount({ email: cleanEmail, password });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiError || err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Authentication failed. Please check your credentials.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await requestEmailOtp(cleanEmail);
      setInfoMessage(res.message);
      setRegisterStep("code");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Could not send verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage("Please enter the 6-digit verification code.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await verifyEmailOtp(email.trim(), cleanCode);
      setVerificationToken(res.verificationToken);
      setInfoMessage("Email verified. Choose a password to finish creating your OpenPlate account.");
      setRegisterStep("password");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Verification code is invalid or expired.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteOtpRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!password || password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await completeEmailOtpRegistration({
        email: email.trim(),
        verificationToken,
        password,
        name: name.trim() || undefined,
      });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Could not create OpenPlate account.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(16, 36, 58, 0.45)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "20px",
      }}
      onClick={isLoading ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        style={{
          backgroundColor: "var(--bg-card-solid)",
          color: "var(--text-primary)",
          width: "100%",
          maxWidth: "440px",
          borderRadius: "var(--radius-panel)",
          boxShadow: "var(--shadow-lg)",
          position: "relative",
          border: "1px solid var(--border-default)",
          maxHeight: "min(90dvh, 660px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Non-scrolling Header with Close Button Separate from Form */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
            padding: "20px 24px 14px 24px",
            borderBottom: "1px solid var(--border-subtle)",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <BrandLogo size={38} alt="OpenPlate logo" />
            <div style={{ minWidth: 0 }}>
              <h2 id="auth-modal-title" style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 2px 0", color: "var(--text-primary)" }}>
                {tab === "login" ? "Sign In to OpenPlate" : "Create OpenPlate Account"}
              </h2>
              <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", margin: 0 }}>
                Sync naming history and manage account preferences
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isLoading}
            style={{
              background: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-sm)",
              padding: "6px",
              color: "var(--text-secondary)",
              cursor: isLoading ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              minWidth: "34px",
              minHeight: "34px",
            }}
            aria-label="Close sign-in modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div style={{ padding: "18px 24px", overflowY: "auto", flex: 1, minHeight: 0 }}>

        {/* Tab Toggle: Sign In vs Create OpenPlate Account */}
        <div
          style={{
            display: "flex",
            backgroundColor: "var(--bg-surface-subtle)",
            padding: "3px",
            borderRadius: "var(--radius-sm)",
            marginBottom: "18px",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => switchTab("login")}
            style={{
              flex: 1,
              padding: "7px 12px",
              fontSize: "13px",
              fontWeight: 600,
              borderRadius: "4px",
              border: "none",
              cursor: "pointer",
              backgroundColor: tab === "login" ? "var(--bg-card-solid)" : "transparent",
              color: tab === "login" ? "var(--text-primary)" : "var(--text-secondary)",
              boxShadow: tab === "login" ? "var(--shadow-soft)" : "none",
              transition: "all 0.15s ease",
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchTab("register")}
            style={{
              flex: 1,
              padding: "7px 12px",
              fontSize: "13px",
              fontWeight: 600,
              borderRadius: "4px",
              border: "none",
              cursor: "pointer",
              backgroundColor: tab === "register" ? "var(--bg-card-solid)" : "transparent",
              color: tab === "register" ? "var(--text-primary)" : "var(--text-secondary)",
              boxShadow: tab === "register" ? "var(--shadow-soft)" : "none",
              transition: "all 0.15s ease",
            }}
          >
            Create Account
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              padding: "10px 12px",
              backgroundColor: "var(--status-error-bg)",
              border: "1px solid var(--status-error-border)",
              borderRadius: "var(--radius-sm)",
              color: "var(--status-error-text)",
              fontSize: "12.5px",
              marginBottom: "14px",
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Info / Success Alert */}
        {infoMessage && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              padding: "10px 12px",
              backgroundColor: "var(--status-success-bg)",
              border: "1px solid var(--status-success-border)",
              borderRadius: "var(--radius-sm)",
              color: "var(--status-success-text)",
              fontSize: "12.5px",
              marginBottom: "14px",
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>{infoMessage}</span>
          </div>
        )}

        {/* Flow 2: Continue with Existing Google Account (Separate from Email OTP) */}
        <div style={{ marginBottom: "16px" }}>
          {authConfig.googleAuthEnabled && authConfig.googleClientId ? (
            <div>
              <div ref={googleButtonRef} style={{ display: "flex", justifyContent: "center" }} />
              <div style={{ fontSize: "11.5px", color: "var(--text-secondary)", textAlign: "center", marginTop: "6px" }}>
                Sign in with an existing Google account (no OpenPlate email OTP required).
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  padding: "9px 12px",
                  backgroundColor: "var(--bg-surface-subtle)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "12px",
                  color: "var(--text-secondary)",
                  marginBottom: "10px",
                  lineHeight: "1.45",
                }}
              >
                <Info size={15} color="var(--accent-teal)" style={{ flexShrink: 0, marginTop: "1px" }} />
                <div>
                  <strong>Continue with Google:</strong> Server OAuth credentials (<code>GOOGLE_CLIENT_ID</code>) are not configured yet.
                </div>
              </div>
              <button
                type="button"
                disabled
                style={{
                  width: "100%",
                  padding: "9px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-default)",
                  backgroundColor: "var(--bg-surface-subtle)",
                  color: "var(--text-secondary)",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  opacity: 0.72,
                }}
              >
                <span>Google Sign-In (Pending Setup)</span>
              </button>
            </>
          )}
        </div>

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", margin: "14px 0", gap: "8px" }}>
          <div style={{ flex: 1, height: "1px", backgroundColor: "var(--border-subtle)" }} />
          <span style={{ fontSize: "11px", color: "var(--text-secondary)", textTransform: "uppercase" }}>or</span>
          <div style={{ flex: 1, height: "1px", backgroundColor: "var(--border-subtle)" }} />
        </div>

        {/* Flow 1A: Sign In with OpenPlate Email + Password */}
        {tab === "login" && (
          <form onSubmit={handleLoginSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                Email Address
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                  disabled={isLoading}
                  style={{
                    width: "100%",
                    padding: "9px 12px 9px 34px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-default)",
                    backgroundColor: "var(--bg-card-solid)",
                    fontSize: "13px",
                    color: "var(--text-primary)",
                    outline: "none",
                  }}
                />
                <Mail size={15} style={{ position: "absolute", left: "10px", top: "11px", color: "var(--text-secondary)" }} />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={isLoading}
                  style={{
                    width: "100%",
                    padding: "9px 12px 9px 34px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-default)",
                    backgroundColor: "var(--bg-card-solid)",
                    fontSize: "13px",
                    color: "var(--text-primary)",
                    outline: "none",
                  }}
                />
                <Lock size={15} style={{ position: "absolute", left: "10px", top: "11px", color: "var(--text-secondary)" }} />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              style={{
                width: "100%",
                marginTop: "4px",
                padding: "10px 16px",
                backgroundColor: "var(--accent-teal)",
                color: "#FFFFFF",
                borderRadius: "var(--radius-sm)",
                fontSize: "13.5px",
                fontWeight: 600,
                cursor: isLoading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                border: "none",
              }}
            >
              {isLoading && <Loader2 size={16} className="spin-animate" />}
              <span>{isLoading ? "Signing In..." : "Sign In"}</span>
            </button>
          </form>
        )}

        {/* Flow 1B: OpenPlate Email OTP Registration (Step 1: Email -> Step 2: Code -> Step 3: Password) */}
        {tab === "register" && (
          <div>
            {!authConfig.emailOtpEnabled && (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  padding: "9px 12px",
                  backgroundColor: "var(--status-warning-bg)",
                  border: "1px solid var(--status-warning-border)",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "12px",
                  color: "var(--status-warning-text)",
                  marginBottom: "12px",
                  lineHeight: "1.45",
                }}
              >
                <Info size={15} style={{ flexShrink: 0, marginTop: "1px" }} />
                <span>
                  Email verification is not configured on this server yet (<code>EMAIL_FROM</code> and a provider key are required).
                </span>
              </div>
            )}

            {registerStep === "email" && (
              <form onSubmit={handleRequestOtp} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                    Email Address (Step 1 of 3)
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      required
                      disabled={isLoading}
                      style={{
                        width: "100%",
                        padding: "9px 12px 9px 34px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                    <Mail size={15} style={{ position: "absolute", left: "10px", top: "11px", color: "var(--text-secondary)" }} />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  style={{
                    width: "100%",
                    padding: "10px 16px",
                    backgroundColor: "var(--accent-teal)",
                    color: "#FFFFFF",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: isLoading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    border: "none",
                  }}
                >
                  {isLoading && <Loader2 size={16} className="spin-animate" />}
                  <span>{isLoading ? "Sending code..." : "Send Verification Code"}</span>
                </button>
              </form>
            )}

            {registerStep === "code" && (
              <form onSubmit={handleVerifyOtp} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                    6-Digit Verification Code (Step 2 of 3)
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      required
                      disabled={isLoading}
                      style={{
                        width: "100%",
                        padding: "9px 12px 9px 34px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "15px",
                        fontFamily: "var(--font-mono)",
                        letterSpacing: "3px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                    <KeyRound size={15} style={{ position: "absolute", left: "10px", top: "12px", color: "var(--text-secondary)" }} />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  style={{
                    width: "100%",
                    padding: "10px 16px",
                    backgroundColor: "var(--accent-teal)",
                    color: "#FFFFFF",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: isLoading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    border: "none",
                  }}
                >
                  {isLoading && <Loader2 size={16} className="spin-animate" />}
                  <span>{isLoading ? "Verifying..." : "Verify Code"}</span>
                </button>

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterStep("email");
                      setErrorMessage(null);
                      setInfoMessage(null);
                    }}
                    style={{ color: "var(--text-secondary)", display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    <ArrowLeft size={13} />
                    <span>Change email</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestOtp()}
                    disabled={isLoading}
                    style={{ color: "var(--accent-teal)", fontWeight: 600 }}
                  >
                    Resend code
                  </button>
                </div>
              </form>
            )}

            {registerStep === "password" && (
              <form onSubmit={handleCompleteOtpRegistration} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                    Display Name (Optional)
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Alex Smith"
                      disabled={isLoading}
                      style={{
                        width: "100%",
                        padding: "9px 12px 9px 34px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                    <UserIcon size={15} style={{ position: "absolute", left: "10px", top: "11px", color: "var(--text-secondary)" }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "4px" }}>
                    Password (Step 3 of 3, min 8 characters)
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      disabled={isLoading}
                      style={{
                        width: "100%",
                        padding: "9px 12px 9px 34px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                    <Lock size={15} style={{ position: "absolute", left: "10px", top: "11px", color: "var(--text-secondary)" }} />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  style={{
                    width: "100%",
                    padding: "10px 16px",
                    backgroundColor: "var(--accent-teal)",
                    color: "#FFFFFF",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: isLoading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    border: "none",
                  }}
                >
                  {isLoading && <Loader2 size={16} className="spin-animate" />}
                  <span>{isLoading ? "Creating Account..." : "Create OpenPlate Account"}</span>
                </button>
              </form>
            )}
          </div>
        )}

        </div>

        {/* Reserved Non-Scrolling Footer: Offline-Use Note */}
        <div
          style={{
            padding: "12px 24px",
            borderTop: "1px solid var(--border-subtle)",
            backgroundColor: "var(--bg-surface-subtle)",
            textAlign: "center",
            fontSize: "12px",
            color: "var(--text-secondary)",
            flexShrink: 0,
          }}
        >
          Offline naming and local tools remain 100% functional without signing in.
        </div>
      </div>
    </div>
  );
};
