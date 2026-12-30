import React, { useState, useEffect, useRef } from "react";
import {
  X,
  User,
  Cloud,
  RefreshCw,
  LogOut,
  CheckCircle2,
  Download,
  ExternalLink,
  Puzzle,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import {
  getCurrentUser,
  updateAccountSettings,
  logoutAccount,
  exportCloudHistory,
  loginAccount,
  registerAccount,
  getAuthConfig,
  getStoredAuthToken,
  ApiError,
} from "../services/api";
import {
  ExtensionConnectionState,
  isExtensionConnectAvailable,
  sendBestEffortExtensionDisconnect,
  sendExtensionTokenHandoff,
} from "../services/extensionHandoff";
import { UserProfile, UserPreferences, CloudHistoryRecord, SessionPlateRecord, AuthConfigResponse } from "../types/plate";
import { SyncStatusInfo, formatSyncTime, deriveSyncStatus } from "../services/syncManager";
import { BrandLogo } from "./BrandLogo";

export interface AccountDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  localRecords?: SessionPlateRecord[];
  cloudRecords?: CloudHistoryRecord[];
  syncStatus?: SyncStatusInfo;
  onSignOut: () => void;
  onUserUpdated?: (user: UserProfile) => void;
  onSync?: () => Promise<void>;
  isSyncing?: boolean;
  onOpenHistory?: () => void;
  onOpenDocs?: () => void;
  onExport?: (format: "json" | "csv") => Promise<void>;
}

export const AccountDashboardModal: React.FC<AccountDashboardModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  localRecords = [],
  cloudRecords = [],
  syncStatus,
  onSignOut,
  onUserUpdated,
  onSync,
  isSyncing = false,
  onOpenHistory,
  onExport,
}) => {
  const [activeTab, setActiveTab] = useState<"profile" | "sync">("profile");
  const [user, setUser] = useState<UserProfile | null>(currentUser);
  const [preferences, setPreferences] = useState<UserPreferences>({});

  // Profile form state
  const [nameInput, setNameInput] = useState(currentUser?.name || "");
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  // Signed-out auth form state (if opened while signed out)
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfigResponse>({
    googleAuthEnabled: false,
    googleClientId: null,
  });

  // Browser extension connection state (B4)
  const [extStatus, setExtStatus] = useState<ExtensionConnectionState>("not_connected");
  const canConnectExtension = isExtensionConnectAvailable();

  // Export loading state
  const [exportLoading, setExportLoading] = useState<"json" | "csv" | null>(null);

  // Focus trap ref
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Sync internal user when currentUser prop changes
  useEffect(() => {
    setUser(currentUser);
    setNameInput(currentUser?.name || "");
  }, [currentUser]);

  // Load user profile & auth config on open
  useEffect(() => {
    if (isOpen) {
      if (currentUser) {
        getCurrentUser()
          .then((data) => {
            if (data?.user) {
              setUser(data.user);
              setNameInput(data.user.name || "");
              setPreferences(data.preferences || {});
            }
          })
          .catch(() => {});
      } else {
        getAuthConfig()
          .then(setAuthConfig)
          .catch(() => {});
      }
      setProfileMessage(null);
      setAuthError(null);
    }
  }, [isOpen, currentUser]);

  // Keyboard accessibility: Escape key and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }

      // Focus trap
      if (e.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const firstElement = focusable[0];
        const lastElement = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    // Focus first interactive element
    setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Scroll lock on body
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Calculate truthful sync status if not supplied
  const effectiveSyncStatus: SyncStatusInfo =
    syncStatus ||
    deriveSyncStatus({
      user,
      localRecords,
      cloudRecords,
      isSyncing,
    });

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileMessage(null);
    try {
      // Note: preserve whatever preferences payload is stored; language is NOT modified
      const updated = await updateAccountSettings({
        name: nameInput.trim() || undefined,
        preferences,
      });
      setUser(updated.user);
      setPreferences(updated.preferences);
      onUserUpdated?.(updated.user);
      setProfileMessage("Account settings updated successfully.");
      setTimeout(() => setProfileMessage(null), 3500);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setProfileMessage(err.message || "Failed to update account.");
      } else {
        setProfileMessage("Failed to update account settings.");
      }
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleSignOutClick = async () => {
    // Best-effort disconnect to browser extension; ignore failures
    sendBestEffortExtensionDisconnect();
    try {
      await logoutAccount();
    } catch {
      // ignore
    }
    setExtStatus("not_connected");
    onSignOut();
    onClose();
  };

  const handleConnectExtension = () => {
    const token = getStoredAuthToken() || "";
    sendExtensionTokenHandoff(token, setExtStatus);
  };

  const handleExportData = async (format: "json" | "csv") => {
    setExportLoading(format);
    try {
      if (onExport) {
        await onExport(format);
      } else {
        await exportCloudHistory(format);
      }
    } catch {
      // ignore
    } finally {
      setExportLoading(null);
    }
  };

  // Signed-out authentication submission
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const cleanEmail = authEmail.trim();
    if (!cleanEmail) {
      setAuthError("Please enter your email address.");
      return;
    }
    if (!authPassword) {
      setAuthError("Please enter your password.");
      return;
    }
    if (authMode === "register" && authPassword.length < 8) {
      setAuthError("Password must be at least 8 characters long.");
      return;
    }

    setAuthLoading(true);
    try {
      if (authMode === "login") {
        const res = await loginAccount({ email: cleanEmail, password: authPassword });
        setUser(res.user);
        onUserUpdated?.(res.user);
      } else {
        const res = await registerAccount({
          email: cleanEmail,
          password: authPassword,
          name: authName.trim() || undefined,
        });
        setUser(res.user);
        onUserUpdated?.(res.user);
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setAuthError(err.message);
      } else if (err instanceof Error) {
        setAuthError(err.message);
      } else {
        setAuthError("Authentication failed. Please check your credentials.");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!authConfig.googleAuthEnabled) {
      setAuthError("Google authentication is not configured on this server (GOOGLE_CLIENT_ID is required).");
      return;
    }
    setAuthError("Use the main Sign In modal to continue with Google.");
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
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        style={{
          backgroundColor: "var(--bg-card-solid)",
          color: "var(--text-primary)",
          width: "100%",
          maxWidth: "640px",
          maxHeight: "min(86dvh, 720px)",
          borderRadius: "var(--radius-panel)",
          boxShadow: "var(--shadow-lg)",
          border: "1px solid var(--border-default)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          position: "relative",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================================================================
            SIGNED-OUT SIGN-IN UI (If opened without authenticated user)
           ================================================================ */}
        {!user ? (
          <>
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "20px 24px 16px 24px",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <BrandLogo size={36} alt="OpenPlate logo" />
                <div>
                  <h2
                    id="account-modal-title"
                    style={{ fontSize: "19px", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}
                  >
                    {authMode === "login" ? "Sign in to OpenPlate" : "Create an Account"}
                  </h2>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", margin: "4px 0 0 0" }}>
                    Synchronize your standardized filenames across devices.
                  </p>
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                style={{
                  background: "var(--bg-surface-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-sm)",
                  padding: "8px",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: "36px",
                  minHeight: "36px",
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div style={{ padding: "24px", overflowY: "auto", flex: 1 }}>
              {authError && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 14px",
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: "var(--status-error-bg)",
                    border: "1px solid var(--status-error-border)",
                    color: "var(--status-error-text)",
                    fontSize: "13px",
                    marginBottom: "16px",
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{authError}</span>
                </div>
              )}

              {/* Real Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authLoading}
                style={{
                  width: "100%",
                  minHeight: "44px",
                  padding: "10px 16px",
                  backgroundColor: "var(--bg-card-solid)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-sm)",
                  color: "var(--text-primary)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  cursor: authLoading ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "10px",
                  boxShadow: "var(--shadow-xs)",
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  margin: "18px 0",
                  color: "var(--text-muted)",
                  fontSize: "12px",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                <div style={{ flex: 1, height: "1px", backgroundColor: "var(--border-subtle)" }} />
                <span>or</span>
                <div style={{ flex: 1, height: "1px", backgroundColor: "var(--border-subtle)" }} />
              </div>

              {/* Email / Password Form */}
              <form onSubmit={handleAuthSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {authMode === "register" && (
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        marginBottom: "4px",
                      }}
                    >
                      Your Name (optional)
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type="text"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Alex Smith"
                        style={{
                          width: "100%",
                          padding: "10px 12px 10px 34px",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border-default)",
                          backgroundColor: "var(--surface-neutral)",
                          fontSize: "13.5px",
                          color: "var(--text-primary)",
                          outline: "none",
                        }}
                      />
                      <User size={15} style={{ position: "absolute", left: "10px", top: "12px", color: "var(--text-secondary)" }} />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      marginBottom: "4px",
                    }}
                  >
                    Email Address
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      style={{
                        width: "100%",
                        padding: "10px 12px 10px 34px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "13.5px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                    <Mail size={15} style={{ position: "absolute", left: "10px", top: "12px", color: "var(--text-secondary)" }} />
                  </div>
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      marginBottom: "4px",
                    }}
                  >
                    Password {authMode === "register" ? "(min. 8 characters)" : ""}
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      style={{
                        width: "100%",
                        padding: "10px 12px 10px 34px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "13.5px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                    <Lock size={15} style={{ position: "absolute", left: "10px", top: "12px", color: "var(--text-secondary)" }} />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  style={{
                    width: "100%",
                    minHeight: "44px",
                    padding: "10px 16px",
                    backgroundColor: "var(--accent-teal)",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: authLoading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    marginTop: "6px",
                  }}
                >
                  <span>{authMode === "login" ? "Sign In" : "Create Account"}</span>
                  <ArrowRight size={15} />
                </button>
              </form>

              {/* Mode Toggle */}
              <div style={{ textAlign: "center", marginTop: "18px", fontSize: "13px", color: "var(--text-secondary)" }}>
                {authMode === "login" ? (
                  <>
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setAuthMode("register")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--accent-teal)",
                        fontWeight: 600,
                        cursor: "pointer",
                        padding: 0,
                        textDecoration: "underline",
                      }}
                    >
                      Register here
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setAuthMode("login")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--accent-teal)",
                        fontWeight: 600,
                        cursor: "pointer",
                        padding: 0,
                        textDecoration: "underline",
                      }}
                    >
                      Sign in here
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          /* ================================================================
              SIGNED-IN ACCOUNT DASHBOARD
             ================================================================ */
          <>
            {/* 1. NON-SCROLLING HEADER: 56px Avatar, Name, Email, Provider, Close Button */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "20px 24px",
                borderBottom: "1px solid var(--border-subtle)",
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "16px", minWidth: 0 }}>
                {/* 56px Avatar */}
                <div
                  style={{
                    width: "56px",
                    height: "56px",
                    borderRadius: "50%",
                    backgroundColor: "var(--surface-teal)",
                    color: "var(--accent-teal)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 700,
                    fontSize: "22px",
                    border: "1px solid var(--border-default)",
                    flexShrink: 0,
                  }}
                >
                  {user.name ? user.name[0].toUpperCase() : user.email[0].toUpperCase()}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h2
                      id="account-modal-title"
                      style={{
                        fontSize: "18px",
                        fontWeight: 700,
                        margin: 0,
                        color: "var(--text-primary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {user.name || "OpenPlate User"}
                    </h2>

                    {/* Auth provider badge ONLY IF backend provided an external provider (e.g. google) */}
                    {user.authProvider && user.authProvider !== "local" && (
                      <span
                        style={{
                          fontSize: "11px",
                          padding: "2px 8px",
                          borderRadius: "12px",
                          backgroundColor: "var(--bg-surface-subtle)",
                          border: "1px solid var(--border-subtle)",
                          color: "var(--text-secondary)",
                          fontWeight: 600,
                          textTransform: "capitalize",
                        }}
                      >
                        {user.authProvider}
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: "13px",
                      color: "var(--text-secondary)",
                      marginTop: "2px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {user.email}
                  </div>
                </div>
              </div>

              {/* Dedicated Close Button Slot (Separate from Sign Out) */}
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                style={{
                  background: "var(--bg-surface-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-sm)",
                  padding: "8px",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: "36px",
                  minHeight: "36px",
                  flexShrink: 0,
                  marginLeft: "12px",
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* 2. TABS BAR: Profile | Sync & data */}
            <div
              style={{
                display: "flex",
                gap: "8px",
                padding: "0 24px",
                borderBottom: "1px solid var(--border-subtle)",
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                style={{
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: 600,
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                  color: activeTab === "profile" ? "var(--accent-teal)" : "var(--text-secondary)",
                  borderBottom: `2px solid ${activeTab === "profile" ? "var(--accent-teal)" : "transparent"}`,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <User size={15} />
                <span>Profile</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("sync")}
                style={{
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: 600,
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                  color: activeTab === "sync" ? "var(--accent-teal)" : "var(--text-secondary)",
                  borderBottom: `2px solid ${activeTab === "sync" ? "var(--accent-teal)" : "transparent"}`,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Cloud size={15} />
                <span>Sync &amp; Data</span>
              </button>
            </div>

            {/* 3. SCROLLING BODY */}
            <div style={{ padding: "24px", overflowY: "auto", flex: 1 }}>
              {/* TAB 1: PROFILE */}
              {activeTab === "profile" && (
                <form onSubmit={handleUpdateProfile} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                  {profileMessage && (
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "13px",
                        backgroundColor: "var(--status-success-bg)",
                        color: "var(--status-success-text)",
                        border: "1px solid var(--status-success-border)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <CheckCircle2 size={16} />
                      <span>{profileMessage}</span>
                    </div>
                  )}

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        marginBottom: "6px",
                      }}
                    >
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g. Alex Smith"
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-default)",
                        backgroundColor: "var(--bg-card-solid)",
                        fontSize: "13.5px",
                        color: "var(--text-primary)",
                        outline: "none",
                      }}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        marginBottom: "6px",
                      }}
                    >
                      Account Email
                    </label>
                    <input
                      type="text"
                      value={user.email}
                      disabled
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-subtle)",
                        backgroundColor: "var(--bg-surface-subtle)",
                        fontSize: "13.5px",
                        color: "var(--text-secondary)",
                        cursor: "not-allowed",
                      }}
                    />
                    <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
                      Email address is managed by your sign-in provider.
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isUpdatingProfile}
                    style={{
                      alignSelf: "flex-start",
                      minHeight: "40px",
                      padding: "8px 20px",
                      backgroundColor: "var(--accent-teal)",
                      color: "#FFFFFF",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: isUpdatingProfile ? "not-allowed" : "pointer",
                      marginTop: "6px",
                    }}
                  >
                    {isUpdatingProfile ? "Saving..." : "Save Settings"}
                  </button>
                </form>
              )}

              {/* TAB 2: SYNC & DATA */}
              {activeTab === "sync" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  {/* Sync Status Card */}
                  <div
                    style={{
                      padding: "16px",
                      borderRadius: "var(--radius-control)",
                      backgroundColor: "var(--bg-surface-subtle)",
                      border: "1px solid var(--border-default)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <div style={{ fontSize: "12px", color: "var(--text-secondary)", fontWeight: 500 }}>Sync Status</div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              backgroundColor:
                                effectiveSyncStatus.kind === "synced"
                                  ? "#10B981"
                                  : effectiveSyncStatus.kind === "syncing"
                                  ? "#0EA5E9"
                                  : effectiveSyncStatus.kind === "pending"
                                  ? "#F59E0B"
                                  : "var(--text-muted)",
                            }}
                          />
                          <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
                            {effectiveSyncStatus.label}
                          </span>
                        </div>
                      </div>

                      {onSync && (
                        <button
                          type="button"
                          onClick={() => onSync()}
                          disabled={isSyncing}
                          style={{
                            minHeight: "36px",
                            padding: "6px 14px",
                            backgroundColor: "var(--bg-card-solid)",
                            border: "1px solid var(--border-default)",
                            borderRadius: "var(--radius-sm)",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            cursor: isSyncing ? "not-allowed" : "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            boxShadow: "var(--shadow-xs)",
                          }}
                        >
                          <RefreshCw size={13} className={isSyncing ? "spin-animate" : ""} />
                          <span>{isSyncing ? "Syncing..." : "Sync now"}</span>
                        </button>
                      )}
                    </div>

                    <div style={{ fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                      {effectiveSyncStatus.description}
                    </div>

                    {/* Metric counts grid */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: "8px",
                        marginTop: "4px",
                        paddingTop: "12px",
                        borderTop: "1px solid var(--border-subtle)",
                      }}
                    >
                      <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)" }}>
                          {effectiveSyncStatus.localCount}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>On this device</div>
                      </div>

                      <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)" }}>
                          {effectiveSyncStatus.cloudCount}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>In cloud</div>
                      </div>

                      <div style={{ textAlign: "center" }}>
                        <div
                          style={{
                            fontSize: "18px",
                            fontWeight: 700,
                            color: effectiveSyncStatus.pendingCount > 0 ? "#F59E0B" : "var(--text-primary)",
                          }}
                        >
                          {effectiveSyncStatus.pendingCount}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>Pending sync</div>
                      </div>
                    </div>

                    {effectiveSyncStatus.lastSyncedAt && (
                      <div style={{ fontSize: "11.5px", color: "var(--text-muted)", textAlign: "center", marginTop: "2px" }}>
                        Last synchronized: {formatSyncTime(effectiveSyncStatus.lastSyncedAt)}
                      </div>
                    )}
                  </div>

                  {/* Actions: Export Data & Open History */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)" }}>
                      History &amp; Exports
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => handleExportData("json")}
                        disabled={exportLoading !== null}
                        style={{
                          flex: 1,
                          minWidth: "120px",
                          minHeight: "40px",
                          padding: "8px 14px",
                          backgroundColor: "var(--bg-card-solid)",
                          border: "1px solid var(--border-default)",
                          borderRadius: "var(--radius-sm)",
                          fontSize: "12.5px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                          cursor: exportLoading !== null ? "not-allowed" : "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          boxShadow: "var(--shadow-xs)",
                        }}
                      >
                        <Download size={14} />
                        <span>{exportLoading === "json" ? "Exporting..." : "Export JSON"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportData("csv")}
                        disabled={exportLoading !== null}
                        style={{
                          flex: 1,
                          minWidth: "120px",
                          minHeight: "40px",
                          padding: "8px 14px",
                          backgroundColor: "var(--bg-card-solid)",
                          border: "1px solid var(--border-default)",
                          borderRadius: "var(--radius-sm)",
                          fontSize: "12.5px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                          cursor: exportLoading !== null ? "not-allowed" : "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          boxShadow: "var(--shadow-xs)",
                        }}
                      >
                        <Download size={14} />
                        <span>{exportLoading === "csv" ? "Exporting..." : "Export CSV"}</span>
                      </button>

                      {onOpenHistory && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenHistory();
                          }}
                          style={{
                            flex: 1,
                            minWidth: "120px",
                            minHeight: "40px",
                            padding: "8px 14px",
                            backgroundColor: "var(--bg-surface-subtle)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: "var(--radius-sm)",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                          }}
                        >
                          <ExternalLink size={14} />
                          <span>Open History</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Documentation & Extension Integration note */}
                  <div
                    style={{
                      padding: "14px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: "var(--bg-surface-subtle)",
                      border: "1px solid var(--border-subtle)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)" }}>
                      <Puzzle size={15} style={{ color: "var(--accent-teal)" }} />
                      <span>OpenPlate Integrations</span>
                    </div>

                    {canConnectExtension && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                          padding: "10px 12px",
                          borderRadius: "var(--radius-sm)",
                          backgroundColor: "var(--bg-card-solid)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <div>
                          <div style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)" }}>
                            Connect browser extension
                          </div>
                          <div style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                            {extStatus === "connected"
                              ? "Connected"
                              : extStatus === "connecting"
                              ? "Connecting..."
                              : extStatus === "failed"
                              ? "Failed"
                              : "Not connected"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleConnectExtension}
                          disabled={extStatus === "connecting"}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "var(--radius-sm)",
                            border: "none",
                            backgroundColor: extStatus === "connected" ? "var(--status-success-bg)" : "var(--accent-teal)",
                            color: extStatus === "connected" ? "var(--status-success-text)" : "#ffffff",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: extStatus === "connecting" ? "wait" : "pointer",
                          }}
                        >
                          {extStatus === "connected"
                            ? "Connected"
                            : extStatus === "connecting"
                            ? "Connecting..."
                            : extStatus === "failed"
                            ? "Retry"
                            : "Connect"}
                        </button>
                      </div>
                    )}

                    <div style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                      Build and load the OpenPlate Chrome Extension locally with{" "}
                      <code style={{ fontFamily: "var(--font-mono)", fontSize: "11px", backgroundColor: "var(--bg-card-solid)", padding: "2px 5px", borderRadius: "3px" }}>
                        npm run extension:build
                      </code>
                      , then load unpacked from <code style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}>extension/dist/</code>.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. NON-SCROLLING STICKY FOOTER: Outlined Sign Out Button */}
            <div
              style={{
                padding: "14px 24px",
                borderTop: "1px solid var(--border-subtle)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "var(--bg-card-solid)",
                flexShrink: 0,
              }}
            >
              <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                Signed in as <strong style={{ color: "var(--text-secondary)" }}>{user.email}</strong>
              </div>

              {/* Outlined Sign Out button - never overlaps with Close in the header */}
              <button
                type="button"
                onClick={handleSignOutClick}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  minHeight: "38px",
                  padding: "7px 16px",
                  backgroundColor: "transparent",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  transition: "background 150ms ease, border-color 150ms ease",
                }}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
