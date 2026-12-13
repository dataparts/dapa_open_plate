import React, { useState, useEffect, useRef } from "react";
import {
  Clock,
  Search,
  Copy,
  Check,
  Trash2,
  X,
  FileText,
  AlertTriangle,
  PanelRightClose
} from "lucide-react";
import { SessionPlateRecord } from "../types/plate";

interface RecentFilesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  recentRecords: SessionPlateRecord[];
  onSelectRecord?: (record: SessionPlateRecord) => void;
  onClearHistory?: () => void;
}

export const RecentFilesPanel: React.FC<RecentFilesPanelProps> = ({
  isOpen,
  onClose,
  recentRecords,
  onSelectRecord,
  onClearHistory,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Keyboard accessibility: Escape to close when in drawer mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopy = async (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const formatRelativeTime = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffSecs = Math.floor(diffMs / 1000);
      const diffMins = Math.floor(diffSecs / 60);
      const diffHours = Math.floor(diffMins / 60);

      if (diffSecs < 60) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "Recently";
    }
  };

  // Helper for middle-truncating very long filenames for clean rows
  const truncateMiddle = (str: string, maxLength = 32): string => {
    if (!str || str.length <= maxLength) return str;
    const startChars = Math.ceil((maxLength - 3) / 2);
    const endChars = Math.floor((maxLength - 3) / 2);
    return `${str.substring(0, startChars)}...${str.substring(str.length - endChars)}`;
  };

  const filteredRecords = recentRecords.filter((record) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      record.generatedName.toLowerCase().includes(q) ||
      record.rawName.toLowerCase().includes(q)
    );
  });

  if (!isOpen) return null;

  return (
    <>
      {/* Drawer Scrim / Backdrop (displayed on screens <1280px) */}
      <div
        className="recent-drawer-scrim"
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(15, 42, 61, 0.4)",
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
          zIndex: 80,
          display: "none",
        }}
        aria-hidden="true"
      />

      {/* Main Panel Shell */}
      <aside
        ref={panelRef}
        aria-label="Recent Standardized Files"
        className="recent-panel-container"
        style={{
          width: "320px",
          backgroundColor: "rgba(255, 255, 255, 0.94)",
          backdropFilter: "var(--glass-blur)",
          WebkitBackdropFilter: "var(--glass-blur)",
          borderLeft: "1px solid var(--border-glass)",
          boxShadow: "var(--shadow-panel-right)",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          height: "100dvh",
          position: "sticky",
          top: 0,
          zIndex: 85,
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            height: "60px",
            padding: "0 18px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Clock size={16} color="var(--accent-teal)" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              Recent Files
            </span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: "10px",
                backgroundColor: "var(--bg-surface-subtle)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {recentRecords.length}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            {recentRecords.length > 0 && onClearHistory && !showClearConfirm && (
              <button
                onClick={() => setShowClearConfirm(true)}
                style={{
                  padding: "6px 8px",
                  fontSize: "11.5px",
                  fontWeight: 600,
                  color: "var(--status-error-text)",
                  borderRadius: "var(--radius-sm)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
                title="Clear all recent files"
                aria-label="Clear all recent files"
              >
                <Trash2 size={13} />
                <span>Clear</span>
              </button>
            )}

            <button
              onClick={onClose}
              style={{
                padding: "6px",
                color: "var(--text-secondary)",
                borderRadius: "var(--radius-sm)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              title="Close recent panel"
              aria-label="Close recent panel"
            >
              <PanelRightClose size={18} />
            </button>
          </div>
        </div>

        {/* Clear Confirmation Bar */}
        {showClearConfirm && (
          <div
            className="recent-clear-confirm"
            style={{
              padding: "10px 14px",
              backgroundColor: "var(--status-warning-bg)",
              borderBottom: "1px solid var(--status-warning-border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              fontSize: "12px",
              color: "var(--status-warning-text)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <AlertTriangle size={14} />
              <span>Clear {recentRecords.length} recent files?</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button
                onClick={() => {
                  onClearHistory?.();
                  setShowClearConfirm(false);
                }}
                style={{
                  padding: "3px 8px",
                  backgroundColor: "var(--status-error-text)",
                  color: "#FFFFFF",
                  fontSize: "11px",
                  fontWeight: 700,
                  borderRadius: "var(--radius-xs)",
                }}
              >
                Yes
              </button>
              <button
                onClick={() => setShowClearConfirm(false)}
                style={{
                  padding: "3px 8px",
                  backgroundColor: "rgba(0, 0, 0, 0.08)",
                  color: "var(--text-primary)",
                  fontSize: "11px",
                  fontWeight: 600,
                  borderRadius: "var(--radius-xs)",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Search Input Filter */}
        {recentRecords.length > 0 && (
          <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border-subtle)" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                backgroundColor: "var(--bg-card-solid)",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-control)",
                padding: "6px 10px",
                boxShadow: "0 1px 2px rgba(15, 42, 61, 0.03)",
              }}
            >
              <Search size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search recent files..."
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "12px",
                  color: "var(--text-primary)",
                  outline: "none",
                  width: "100%",
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  style={{ color: "var(--text-muted)", padding: "1px" }}
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Scrollable File Rows */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "10px 12px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          {filteredRecords.length === 0 ? (
            <div
              style={{
                padding: "48px 16px",
                textAlign: "center",
                color: "var(--text-muted)",
                fontSize: "13px",
              }}
            >
              <FileText size={28} style={{ margin: "0 auto 10px auto", opacity: 0.4 }} />
              <div style={{ fontWeight: 600, color: "var(--text-secondary)", marginBottom: "4px" }}>
                {searchQuery ? "No matches found" : "Files you standardize will appear here."}
              </div>
              <div style={{ fontSize: "12px", maxWidth: "220px", margin: "0 auto" }}>
                {searchQuery
                  ? "Try searching for a different keyword or file extension."
                  : "Standardize files via free-text, structured inputs, or file drops."}
              </div>
            </div>
          ) : (
            filteredRecords.map((record) => {
              const isCopied = copiedId === record.id;
              const relativeTime = formatRelativeTime(record.createdAt);

              return (
                <div
                  key={record.id}
                  className={`recent-file-row ${isCopied ? "is-updated" : ""}`}
                  onClick={() => onSelectRecord?.(record)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "var(--radius-control)",
                    backgroundColor: "var(--bg-card-solid)",
                    border: "1px solid var(--border-glass)",
                    boxShadow: "0 1px 3px rgba(15, 42, 61, 0.03)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                    transition: "all var(--transition-fast)",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "var(--border-default)";
                    e.currentTarget.style.backgroundColor = "var(--bg-surface-hover)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "var(--border-glass)";
                    e.currentTarget.style.backgroundColor = "var(--bg-card-solid)";
                  }}
                >
                  {/* Top: Standardized Name & Copy Button */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={record.generatedName}
                    >
                      {truncateMiddle(record.generatedName, 30)}
                    </span>

                    <button
                      onClick={(e) => handleCopy(e, record.generatedName, record.id)}
                      style={{
                        padding: "3px 6px",
                        borderRadius: "var(--radius-xs)",
                        fontSize: "11px",
                        fontWeight: 600,
                        color: isCopied ? "var(--status-success-text)" : "var(--text-secondary)",
                        backgroundColor: isCopied ? "var(--status-success-bg)" : "var(--bg-surface-subtle)",
                        border: "1px solid var(--border-subtle)",
                        flexShrink: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                        transition: "all var(--transition-fast)",
                      }}
                      title="Copy standardized name"
                      aria-label="Copy standardized name"
                    >
                      {isCopied ? <Check size={11} /> : <Copy size={11} />}
                      <span>{isCopied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>

                  {/* Bottom: Raw Name & Relative Timestamp */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                      fontSize: "11px",
                      color: "var(--text-muted)",
                    }}
                  >
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: "180px",
                      }}
                      title={`Original: ${record.rawName}`}
                    >
                      {record.rawName}
                    </span>
                    <span style={{ flexShrink: 0 }}>{relativeTime}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Responsive CSS for <1280px drawer mode */}
        <style>{`
          @media (max-width: 1279px) {
            .recent-panel-container {
              position: fixed !important;
              right: 0;
              top: 0;
              bottom: 0;
              width: 320px !important;
              z-index: 100 !important;
              box-shadow: -8px 0 32px rgba(15, 42, 61, 0.25) !important;
            }
            .recent-drawer-scrim {
              display: block !important;
            }
          }
        `}</style>

        {/* Keyframes & Animation Styles */}
        <style>{`
          @keyframes recentDrawerIn {
            from { opacity: 0; transform: translateX(18px); }
            to { opacity: 1; transform: translateX(0); }
          }
          @keyframes recentScrimIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          @keyframes recentRowIn {
            from { opacity: 0; transform: translateY(6px); }
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes recentUpdated {
            0% { background-color: var(--status-success-bg); transform: scale(1); }
            55% { background-color: var(--status-success-bg); transform: scale(1.012); }
            100% { background-color: var(--bg-card-solid); transform: scale(1); }
          }
          .recent-panel-container {
            animation: recentDrawerIn var(--transition-slow);
          }
          .recent-drawer-scrim {
            animation: recentScrimIn var(--transition-normal);
          }
          .recent-clear-confirm {
            animation: recentRowIn var(--transition-normal);
          }
          .recent-file-row {
            animation: recentRowIn var(--transition-normal) both;
            transition: transform var(--transition-fast), border-color var(--transition-fast), background-color var(--transition-fast), box-shadow var(--transition-fast) !important;
          }
          .recent-file-row:hover {
            transform: translateY(-1px);
            box-shadow: 0 5px 14px rgba(15, 42, 61, 0.08) !important;
          }
          .recent-file-row:focus-within {
            border-color: var(--border-focus) !important;
          }
          .recent-file-row.is-updated {
            animation: recentUpdated 650ms var(--ease-smooth);
          }
          @media (prefers-reduced-motion: reduce) {
            .recent-panel-container,
            .recent-drawer-scrim,
            .recent-clear-confirm,
            .recent-file-row,
            .recent-file-row.is-updated {
              animation: none !important;
              transition: none !important;
              transform: none !important;
            }
          }
        `}</style>
      </aside>
    </>
  );
};

export default RecentFilesPanel;
