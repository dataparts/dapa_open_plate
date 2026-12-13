import React, { useState } from "react";
import {
  Settings,
  PanelRight,
  PanelLeft,
  Shield,
  Download,
  Trash2,
  Chrome,
  Cloud,
  Check,
  AlertTriangle,
} from "lucide-react";
import { SessionPlateRecord, UserProfile } from "../types/plate";
import { SyncStatusInfo } from "../services/syncManager";

interface SettingsViewProps {
  isSidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  isRecentPanelOpen: boolean;
  onToggleRecentPanel: () => void;
  records: SessionPlateRecord[];
  onClearHistory: () => void;
  user: UserProfile | null;
  syncStatus: SyncStatusInfo;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  isSidebarCollapsed,
  onToggleSidebarCollapse,
  isRecentPanelOpen,
  onToggleRecentPanel,
  records,
  onClearHistory,
  user,
  syncStatus,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [exported, setExported] = useState(false);

  const handleExportLocal = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(records, null, 2));
    const anchor = document.createElement("a");
    anchor.setAttribute("href", dataStr);
    anchor.setAttribute("download", `openplate_local_history_${new Date().toISOString().split("T")[0]}.json`);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setExported(true);
    setTimeout(() => setExported(false), 2000);
  };

  return (
    <div style={{ width: "100%", maxWidth: "840px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Page Title */}
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Settings size={24} color="var(--accent-teal)" />
          <h1
            style={{
              fontSize: "28px",
              fontWeight: 800,
              color: "var(--brand-navy)",
              letterSpacing: "-0.025em",
              lineHeight: 1.15,
            }}
          >
            Workspace <span className="gradient-phrase">Settings</span>
          </h1>
        </div>
        <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginTop: "6px" }}>
          Configure layout preferences, manage local device storage, and review privacy &amp; extension status.
        </p>
      </div>

      {/* 1. Layout & Workspace Preferences */}
      <section
        className="glass-panel"
        style={{
          padding: "24px",
          backgroundColor: "#FFFFFF",
          borderRadius: "var(--radius-panel)",
          border: "1px solid var(--border-default)",
          boxShadow: "var(--shadow-soft)",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <PanelRight size={18} color="var(--accent-teal)" />
          <h2 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>
            Layout &amp; Navigation
          </h2>
        </div>

        {/* Toggle: Recent Files Panel */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            padding: "12px 14px",
            borderRadius: "var(--radius-control)",
            backgroundColor: "var(--bg-surface-subtle)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div>
            <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
              Show Recent Files panel
            </div>
            <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
              Keep the right-side Recent Files drawer open on Generation, Decoder, and Validator views.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isRecentPanelOpen}
            aria-label="Toggle Recent Files panel"
            onClick={onToggleRecentPanel}
            style={{
              padding: "7px 14px",
              borderRadius: "var(--radius-pill)",
              fontSize: "12.5px",
              fontWeight: 600,
              backgroundColor: isRecentPanelOpen ? "var(--accent-teal)" : "#FFFFFF",
              color: isRecentPanelOpen ? "#FFFFFF" : "var(--text-secondary)",
              border: `1px solid ${isRecentPanelOpen ? "var(--accent-teal)" : "var(--border-default)"}`,
              minWidth: "74px",
              minHeight: "36px",
              transition: "all var(--transition-fast)",
              flexShrink: 0,
            }}
          >
            {isRecentPanelOpen ? "On" : "Off"}
          </button>
        </div>

        {/* Toggle: Compact Sidebar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            padding: "12px 14px",
            borderRadius: "var(--radius-control)",
            backgroundColor: "var(--bg-surface-subtle)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            <PanelLeft size={16} color="var(--text-secondary)" style={{ marginTop: "3px", flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                Compact navigation sidebar
              </div>
              <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                Collapse the left navigation bar to an icon rail on desktop screens.
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isSidebarCollapsed}
            aria-label="Toggle compact navigation sidebar"
            onClick={onToggleSidebarCollapse}
            style={{
              padding: "7px 14px",
              borderRadius: "var(--radius-pill)",
              fontSize: "12.5px",
              fontWeight: 600,
              backgroundColor: isSidebarCollapsed ? "var(--accent-teal)" : "#FFFFFF",
              color: isSidebarCollapsed ? "#FFFFFF" : "var(--text-secondary)",
              border: `1px solid ${isSidebarCollapsed ? "var(--accent-teal)" : "var(--border-default)"}`,
              minWidth: "74px",
              minHeight: "36px",
              transition: "all var(--transition-fast)",
              flexShrink: 0,
            }}
          >
            {isSidebarCollapsed ? "On" : "Off"}
          </button>
        </div>
      </section>

      {/* 2. Local Storage & Offline Privacy */}
      <section
        className="glass-panel"
        style={{
          padding: "24px",
          backgroundColor: "#FFFFFF",
          borderRadius: "var(--radius-panel)",
          border: "1px solid var(--border-default)",
          boxShadow: "var(--shadow-soft)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Shield size={18} color="var(--accent-teal)" />
          <h2 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>
            Local Storage &amp; Privacy
          </h2>
        </div>

        <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
          OpenPlate runs deterministic Spec 3.0 naming locally in your browser. File contents never leave your device, and{" "}
          <strong style={{ color: "var(--text-primary)" }}>{records.length}</strong>{" "}
          {records.length === 1 ? "record is" : "records are"} currently saved in local browser storage.
        </p>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handleExportLocal}
            disabled={records.length === 0}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "var(--radius-control)",
              backgroundColor: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-default)",
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--text-primary)",
              cursor: records.length === 0 ? "not-allowed" : "pointer",
              opacity: records.length === 0 ? 0.55 : 1,
              minHeight: "40px",
            }}
          >
            {exported ? <Check size={14} color="var(--accent-teal)" /> : <Download size={14} color="var(--accent-teal)" />}
            <span>{exported ? "Exported JSON" : "Export Local History"}</span>
          </button>

          {records.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "var(--radius-control)",
                backgroundColor: "var(--status-error-bg)",
                border: "1px solid var(--status-error-border)",
                fontSize: "13px",
                fontWeight: 600,
                color: "var(--status-error-text)",
                minHeight: "40px",
              }}
            >
              <Trash2 size={14} />
              <span>Clear Local History</span>
            </button>
          )}

          {confirmClear && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "6px 12px",
                borderRadius: "var(--radius-control)",
                backgroundColor: "var(--status-error-bg)",
                border: "1px solid var(--status-error-border)",
              }}
            >
              <AlertTriangle size={14} color="var(--status-error-text)" />
              <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--status-error-text)" }}>
                Remove all local records?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClear(false);
                }}
                style={{
                  padding: "4px 10px",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--status-error-text)",
                  color: "#FFFFFF",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                style={{
                  padding: "4px 10px",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "#FFFFFF",
                  border: "1px solid var(--border-default)",
                  color: "var(--text-primary)",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 3. Account & Sync Summary + Browser Extension */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "18px",
        }}
      >
        <section
          className="glass-panel"
          style={{
            padding: "20px",
            backgroundColor: "#FFFFFF",
            borderRadius: "var(--radius-panel)",
            border: "1px solid var(--border-default)",
            boxShadow: "var(--shadow-soft)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Cloud size={17} color="var(--accent-teal)" />
            <h2 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>
              Account &amp; Cloud Sync
            </h2>
          </div>
          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>
            {user ? `Signed in as ${user.email}` : "Local only"} · {syncStatus.label}
          </div>
          <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            Use the account card at the bottom of the left sidebar to sign in, sync history, or sign out.
          </p>
        </section>

        <section
          className="glass-panel"
          style={{
            padding: "20px",
            backgroundColor: "#FFFFFF",
            borderRadius: "var(--radius-panel)",
            border: "1px solid var(--border-default)",
            boxShadow: "var(--shadow-soft)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Chrome size={17} color="var(--accent-teal)" />
            <h2 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>
              Browser Extension (Chrome &amp; Edge)
            </h2>
          </div>
          <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            Standardize browser downloads automatically using the Manifest V3 extension. Build locally with{" "}
            <code style={{ fontFamily: "var(--font-mono)", fontSize: "11.5px", color: "var(--text-primary)" }}>
              npm run extension:build
            </code>{" "}
            and load unpacked from{" "}
            <code style={{ fontFamily: "var(--font-mono)", fontSize: "11.5px", color: "var(--text-primary)" }}>
              extension/dist/
            </code>
            .
          </p>
        </section>
      </div>
    </div>
  );
};

export default SettingsView;
