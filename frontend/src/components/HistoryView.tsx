import React, { useState, useMemo } from "react";
import {
  Clock,
  Search,
  Copy,
  Check,
  Trash2,
  Download,
  Cloud,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertTriangle,
  Database,
  User,
} from "lucide-react";
import { SessionPlateRecord, CloudHistoryRecord, UserProfile } from "../types/plate";
import { SyncStatusInfo, formatSyncTime } from "../services/syncManager";
import { TransformationInspector } from "./TransformationInspector";

export interface UnifiedHistoryItem {
  id: string;
  rawName: string;
  standardizedName: string;
  createdAt: string;
  isSynced: boolean;
  cloudId?: string;
  trace?: any;
}

interface HistoryViewProps {
  records: SessionPlateRecord[];
  cloudRecords: CloudHistoryRecord[];
  onSelectRecord?: (record: SessionPlateRecord) => void;
  onClearHistory: () => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onOpenAccount: () => void;
  onSync: () => Promise<void>;
  isSyncing: boolean;
  syncStatus: SyncStatusInfo;
  onDeleteCloudRecord?: (id: string) => Promise<void>;
  onClearCloudHistory?: () => Promise<void>;
  onExportCloud?: (format: "json" | "csv") => Promise<void>;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  cloudRecords,
  onSelectRecord,
  onClearHistory,
  user,
  onOpenAccount,
  onSync,
  isSyncing,
  syncStatus,
  onDeleteCloudRecord,
  onClearCloudHistory,
  onExportCloud,
}) => {
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "synced" | "local">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);

  // Dialogs & menus
  const [showClearLocalConfirm, setShowClearLocalConfirm] = useState(false);
  const [showClearCloudConfirm, setShowClearCloudConfirm] = useState(false);
  const [showCloudMenu, setShowCloudMenu] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<UnifiedHistoryItem | null>(null);

  // Copy handler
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

  // Local JSON Export
  const handleExportLocalJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(records, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `openplate_local_history_${new Date().toISOString().split("T")[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Merge local and cloud records into a deduplicated unified list
  const unifiedItems = useMemo<UnifiedHistoryItem[]>(() => {
    const itemsMap = new Map<string, UnifiedHistoryItem>();

    // 1. Add all cloud records (they are confirmed synced)
    for (const c of cloudRecords) {
      const key = `${c.rawName.trim()}:::${c.standardizedName.trim()}`;
      itemsMap.set(key, {
        id: c.id,
        rawName: c.rawName,
        standardizedName: c.standardizedName,
        createdAt: c.createdAt,
        isSynced: true,
        cloudId: c.id,
      });
    }

    // 2. Add or merge local records
    for (const loc of records) {
      const key = `${loc.rawName.trim()}:::${loc.generatedName.trim()}`;
      if (itemsMap.has(key)) {
        // Already in cloud: preserve trace from local record
        const existing = itemsMap.get(key)!;
        if (!existing.trace && loc.trace) {
          existing.trace = loc.trace;
        }
      } else {
        // Not in cloud yet: Local only
        itemsMap.set(key, {
          id: loc.id,
          rawName: loc.rawName,
          standardizedName: loc.generatedName,
          createdAt: loc.createdAt,
          isSynced: false,
          trace: loc.trace,
        });
      }
    }

    // Sort descending by creation date
    return Array.from(itemsMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [records, cloudRecords]);

  // Filter items
  const filteredItems = useMemo(() => {
    return unifiedItems.filter((item) => {
      // Filter tab
      if (filterMode === "synced" && !item.isSynced) return false;
      if (filterMode === "local" && item.isSynced) return false;

      // Search query
      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return item.standardizedName.toLowerCase().includes(q) || item.rawName.toLowerCase().includes(q);
    });
  }, [unifiedItems, filterMode, search]);

  const syncedCount = unifiedItems.filter((i) => i.isSynced).length;
  const localOnlyCount = unifiedItems.filter((i) => !i.isSynced).length;

  return (
    <div style={{ width: "100%", maxWidth: "1280px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* 1. Header with Two-Tone Accent and Counts */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "14px",
        }}
      >
        <div>
          <h1
            style={{
              fontSize: "30px",
              fontWeight: 800,
              color: "var(--brand-navy)",
              letterSpacing: "-0.025em",
              lineHeight: 1.15,
            }}
          >
            Standardization <span className="gradient-phrase">History</span>
          </h1>
          <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginTop: "4px" }}>
            {records.length} on this device · {syncedCount} synced to cloud
          </p>
        </div>

        {/* Global Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {records.length > 0 && (
            <button
              onClick={handleExportLocalJson}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "var(--radius-control)",
                backgroundColor: "#FFFFFF",
                border: "1px solid var(--border-default)",
                fontSize: "13px",
                fontWeight: 600,
                color: "var(--text-primary)",
                boxShadow: "var(--shadow-soft)",
                minHeight: "40px",
              }}
              title="Export local device records as JSON"
            >
              <Download size={14} color="var(--accent-teal)" />
              <span>Export</span>
            </button>
          )}

          {records.length > 0 && (
            <button
              onClick={() => setShowClearLocalConfirm(true)}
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
              title="Clear records stored on this device"
            >
              <Trash2 size={14} />
              <span>Clear Local</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Compact One-Row Sync Card */}
      <div
        className="glass-panel"
        style={{
          padding: "12px 18px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          backgroundColor: user ? "rgba(255, 255, 255, 0.85)" : "rgba(241, 245, 249, 0.7)",
          borderRadius: "var(--radius-card)",
          border: "1px solid var(--border-glass)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              backgroundColor: user ? "rgba(20, 184, 166, 0.12)" : "rgba(100, 116, 139, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: user ? "var(--accent-teal)" : "var(--text-muted)",
              flexShrink: 0,
            }}
          >
            <Cloud size={16} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--text-primary)" }}>
                {syncStatus.label}
              </span>
              {syncStatus.lastSyncedAt && (
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  · Last synced {formatSyncTime(syncStatus.lastSyncedAt)}
                </span>
              )}
            </div>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "1px" }}>
              {syncStatus.description}
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {user ? (
            <>
              <button
                onClick={() => onSync()}
                disabled={isSyncing}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 16px",
                  borderRadius: "var(--radius-pill)",
                  backgroundColor: "var(--accent-teal)",
                  color: "#FFFFFF",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: isSyncing ? "not-allowed" : "pointer",
                  boxShadow: "0 2px 8px rgba(13, 148, 136, 0.25)",
                  minHeight: "36px",
                  transition: "all var(--transition-fast)",
                }}
              >
                <RefreshCw size={13} className={isSyncing ? "spin-animate" : ""} />
                <span>{isSyncing ? "Syncing..." : "Sync now"}</span>
              </button>

              {/* Cloud Options Dropdown Menu */}
              <div style={{ position: "relative" }}>
                <button
                  type="button"
                  onClick={() => setShowCloudMenu(!showCloudMenu)}
                  style={{
                    padding: "7px 12px",
                    borderRadius: "var(--radius-pill)",
                    backgroundColor: "#FFFFFF",
                    border: "1px solid var(--border-default)",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    minHeight: "36px",
                  }}
                  aria-expanded={showCloudMenu}
                  aria-haspopup="true"
                >
                  <Database size={13} color="var(--accent-teal)" />
                  <span>Cloud options</span>
                  <ChevronDown size={13} />
                </button>

                {showCloudMenu && (
                  <div
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "calc(100% + 6px)",
                      width: "220px",
                      backgroundColor: "#FFFFFF",
                      borderRadius: "var(--radius-card)",
                      boxShadow: "var(--shadow-lg)",
                      border: "1px solid var(--border-subtle)",
                      padding: "6px",
                      zIndex: 100,
                      display: "flex",
                      flexDirection: "column",
                      gap: "2px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowCloudMenu(false);
                        onSync();
                      }}
                      style={{
                        padding: "8px 12px",
                        textAlign: "left",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        borderRadius: "var(--radius-sm)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <RefreshCw size={13} color="var(--accent-teal)" />
                      <span>Sync local records</span>
                    </button>
                    {onExportCloud && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCloudMenu(false);
                            onExportCloud("json");
                          }}
                          style={{
                            padding: "8px 12px",
                            textAlign: "left",
                            fontSize: "13px",
                            color: "var(--text-primary)",
                            borderRadius: "var(--radius-sm)",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <Download size={13} />
                          <span>Export Cloud JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCloudMenu(false);
                            onExportCloud("csv");
                          }}
                          style={{
                            padding: "8px 12px",
                            textAlign: "left",
                            fontSize: "13px",
                            color: "var(--text-primary)",
                            borderRadius: "var(--radius-sm)",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <Download size={13} />
                          <span>Export Cloud CSV</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowCloudMenu(false);
                        onOpenAccount();
                      }}
                      style={{
                        padding: "8px 12px",
                        textAlign: "left",
                        fontSize: "13px",
                        color: "var(--text-primary)",
                        borderRadius: "var(--radius-sm)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <User size={13} color="var(--accent-teal)" />
                      <span>Account &amp; sync settings</span>
                    </button>
                    {onClearCloudHistory && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCloudMenu(false);
                          setShowClearCloudConfirm(true);
                        }}
                        style={{
                          padding: "8px 12px",
                          textAlign: "left",
                          fontSize: "13px",
                          color: "var(--status-error-text)",
                          borderRadius: "var(--radius-sm)",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          borderTop: "1px solid var(--border-subtle)",
                          marginTop: "4px",
                        }}
                      >
                        <Trash2 size={13} />
                        <span>Clear all cloud history</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <span
              style={{
                fontSize: "12.5px",
                color: "var(--text-secondary)",
                fontWeight: 500,
              }}
            >
              Sign in from the sidebar to sync
            </span>
          )}
        </div>
      </div>

      {/* 3. Sticky Toolbar: Search + Filter Chips */}
      <div
        className="glass-panel"
        style={{
          position: "sticky",
          top: "60px",
          zIndex: 20,
          padding: "12px 18px",
          backgroundColor: "rgba(245, 248, 249, 0.95)",
          backdropFilter: "var(--glass-blur)",
          WebkitBackdropFilter: "var(--glass-blur)",
          borderRadius: "var(--radius-card)",
          border: "1px solid var(--border-glass)",
          boxShadow: "var(--shadow-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        {/* Full-width Search on Left */}
        <div style={{ position: "relative", flex: 1, minWidth: "240px" }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by standardized name or original file..."
            style={{
              width: "100%",
              padding: "9px 14px 9px 36px",
              borderRadius: "var(--radius-control)",
              border: "1px solid var(--border-default)",
              backgroundColor: "#FFFFFF",
              fontSize: "13.5px",
              color: "var(--text-primary)",
              outline: "none",
            }}
          />
          <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
        </div>

        {/* Filter Chips: All / Synced / Local only */}
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            style={{
              padding: "6px 14px",
              borderRadius: "var(--radius-pill)",
              fontSize: "12.5px",
              fontWeight: filterMode === "all" ? 700 : 500,
              backgroundColor: filterMode === "all" ? "var(--brand-navy)" : "#FFFFFF",
              color: filterMode === "all" ? "#FFFFFF" : "var(--text-secondary)",
              border: `1px solid ${filterMode === "all" ? "var(--brand-navy)" : "var(--border-default)"}`,
              cursor: "pointer",
            }}
          >
            All ({unifiedItems.length})
          </button>

          <button
            type="button"
            onClick={() => setFilterMode("synced")}
            style={{
              padding: "6px 14px",
              borderRadius: "var(--radius-pill)",
              fontSize: "12.5px",
              fontWeight: filterMode === "synced" ? 700 : 500,
              backgroundColor: filterMode === "synced" ? "var(--accent-teal)" : "#FFFFFF",
              color: filterMode === "synced" ? "#FFFFFF" : "var(--text-secondary)",
              border: `1px solid ${filterMode === "synced" ? "var(--accent-teal)" : "var(--border-default)"}`,
              cursor: "pointer",
            }}
          >
            Synced ({syncedCount})
          </button>

          <button
            type="button"
            onClick={() => setFilterMode("local")}
            style={{
              padding: "6px 14px",
              borderRadius: "var(--radius-pill)",
              fontSize: "12.5px",
              fontWeight: filterMode === "local" ? 700 : 500,
              backgroundColor: filterMode === "local" ? "var(--text-secondary)" : "#FFFFFF",
              color: filterMode === "local" ? "#FFFFFF" : "var(--text-secondary)",
              border: `1px solid ${filterMode === "local" ? "var(--text-secondary)" : "var(--border-default)"}`,
              cursor: "pointer",
            }}
          >
            Local only ({localOnlyCount})
          </button>
        </div>
      </div>

      {/* 4. Unified List */}
      <div style={{ width: "100%" }}>
        {filteredItems.length === 0 ? (
          /* Empty State */
          <div
            className="glass-panel"
            style={{
              padding: "48px 24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "12px",
              backgroundColor: "#FFFFFF",
            }}
          >
            <Clock size={32} color="var(--text-muted)" />
            <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>
              {search.trim() ? "No matching records found" : "No standardization history yet"}
            </h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", maxWidth: "420px" }}>
              {search.trim()
                ? "Try searching with a different term or clear the filter."
                : "Filenames you standardize in the Generation tool will appear here automatically."}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {filteredItems.map((item) => {
              const isExpanded = expandedTraceId === item.id;
              const formattedDate = new Date(item.createdAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              });

              return (
                <div
                  key={item.id}
                  className="history-row glass-panel"
                  style={{
                    padding: "16px 20px",
                    backgroundColor: "#FFFFFF",
                    borderRadius: "var(--radius-card)",
                    border: "1px solid var(--border-default)",
                    boxShadow: "var(--shadow-soft)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    transition: "border-color var(--transition-fast)",
                  }}
                >
                  {/* Row Columns Container */}
                  <div
                    className="history-grid-row"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(260px, 1.8fr) minmax(180px, 1.2fr) 160px 100px 140px",
                      gap: "14px",
                      alignItems: "center",
                    }}
                  >
                    {/* Col 1: Standardized Name */}
                    <div style={{ minWidth: 0 }}>
                      <div
                        onClick={() => {
                          if (onSelectRecord) {
                            const match = records.find(
                              (r) => r.id === item.id || r.generatedName === item.standardizedName
                            );
                            if (match) onSelectRecord(match);
                          }
                        }}
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "15px",
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          overflowWrap: "anywhere",
                          wordBreak: "break-word",
                          lineHeight: 1.4,
                          cursor: onSelectRecord ? "pointer" : "default",
                        }}
                        title={onSelectRecord ? "Click to open in Generator" : undefined}
                      >
                        {item.standardizedName}
                      </div>
                    </div>

                    {/* Col 2: Original File */}
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "13px",
                          color: "var(--text-secondary)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={`Original: ${item.rawName}`}
                      >
                        {item.rawName}
                      </div>
                    </div>

                    {/* Col 3: Date & Time */}
                    <div style={{ fontSize: "12px", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                      {formattedDate}
                    </div>

                    {/* Col 4: Sync Badge */}
                    <div>
                      {item.isSynced ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "3px 8px",
                            borderRadius: "var(--radius-pill)",
                            backgroundColor: "var(--status-success-bg)",
                            border: "1px solid var(--status-success-border)",
                            color: "var(--status-success-text)",
                            fontSize: "11px",
                            fontWeight: 700,
                          }}
                        >
                          <Cloud size={11} />
                          <span>Synced</span>
                        </span>
                      ) : (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "3px 8px",
                            borderRadius: "var(--radius-pill)",
                            backgroundColor: "var(--bg-surface-subtle)",
                            border: "1px solid var(--border-default)",
                            color: "var(--text-secondary)",
                            fontSize: "11px",
                            fontWeight: 600,
                          }}
                        >
                          <span>Local only</span>
                        </span>
                      )}
                    </div>

                    {/* Col 5: Actions */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                      {/* Copy Button */}
                      <button
                        onClick={(e) => handleCopy(e, item.standardizedName, item.id)}
                        style={{
                          padding: "6px 10px",
                          borderRadius: "var(--radius-sm)",
                          backgroundColor: copiedId === item.id ? "var(--status-success-bg)" : "var(--bg-surface-subtle)",
                          border: `1px solid ${copiedId === item.id ? "var(--status-success-border)" : "var(--border-default)"}`,
                          color: copiedId === item.id ? "var(--status-success-text)" : "var(--text-primary)",
                          fontSize: "12px",
                          fontWeight: 600,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          cursor: "pointer",
                        }}
                        title="Copy filename"
                      >
                        {copiedId === item.id ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedId === item.id ? "Copied" : "Copy"}</span>
                      </button>

                      {/* Trace Expand Button */}
                      {item.trace && (
                        <button
                          onClick={() => setExpandedTraceId(isExpanded ? null : item.id)}
                          style={{
                            padding: "6px 8px",
                            borderRadius: "var(--radius-sm)",
                            backgroundColor: isExpanded ? "rgba(20, 184, 166, 0.12)" : "var(--bg-surface-subtle)",
                            border: "1px solid var(--border-default)",
                            color: isExpanded ? "var(--accent-teal)" : "var(--text-secondary)",
                            fontSize: "12px",
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            cursor: "pointer",
                          }}
                          title="Inspect trace"
                        >
                          <span>Trace</span>
                          {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </button>
                      )}

                      {/* Per-record cloud delete */}
                      {item.cloudId && onDeleteCloudRecord && (
                        <button
                          onClick={() => setDeleteConfirmItem(item)}
                          disabled={deletingId === item.cloudId}
                          style={{
                            padding: "6px",
                            borderRadius: "var(--radius-sm)",
                            color: "var(--text-muted)",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                          title="Delete from cloud history"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Trace Inspector */}
                  {isExpanded && item.trace && (
                    <div style={{ marginTop: "4px", borderTop: "1px solid var(--border-subtle)", paddingTop: "12px" }}>
                      <TransformationInspector trace={item.trace} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Dialog: Clear Local History */}
      {showClearLocalConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px",
          }}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "var(--radius-card)",
              padding: "24px",
              maxWidth: "420px",
              width: "100%",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--status-error-text)", marginBottom: "8px" }}>
              <AlertTriangle size={18} />
              <h3 style={{ fontSize: "16px", fontWeight: 700 }}>Clear Local History?</h3>
            </div>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              This will remove all {records.length} standardized records stored on this device. Cloud records are not affected.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
              <button
                type="button"
                onClick={() => setShowClearLocalConfirm(false)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--border-default)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setShowClearLocalConfirm(false);
                }}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-control)",
                  backgroundColor: "var(--status-error-bg)",
                  border: "1px solid var(--status-error-border)",
                  color: "var(--status-error-text)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Clear Local
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Clear Cloud History */}
      {showClearCloudConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px",
          }}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "var(--radius-card)",
              padding: "24px",
              maxWidth: "420px",
              width: "100%",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--status-error-text)", marginBottom: "8px" }}>
              <AlertTriangle size={18} />
              <h3 style={{ fontSize: "16px", fontWeight: 700 }}>Clear All Cloud History?</h3>
            </div>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              This will permanently delete all synchronized records from your cloud account. Local device records remain intact.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
              <button
                type="button"
                onClick={() => setShowClearCloudConfirm(false)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--border-default)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (onClearCloudHistory) {
                    await onClearCloudHistory();
                  }
                  setShowClearCloudConfirm(false);
                }}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-control)",
                  backgroundColor: "var(--status-error-bg)",
                  border: "1px solid var(--status-error-border)",
                  color: "var(--status-error-text)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Clear Cloud
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Delete One Cloud Record */}
      {deleteConfirmItem && (
        <div
          role="presentation"
          onKeyDown={(event) => {
            if (event.key === "Escape") setDeleteConfirmItem(null);
          }}
          style={{
            position: "fixed", inset: 0, backgroundColor: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 1000, padding: "20px", animation: "pageFadeRise var(--transition-normal)",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-record-title"
            aria-describedby="delete-record-description"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.96)", border: "1px solid var(--border-glass)",
              borderRadius: "var(--radius-card)", padding: "24px", maxWidth: "460px", width: "100%",
              boxShadow: "var(--shadow-lg)", backdropFilter: "var(--glass-blur)",
              WebkitBackdropFilter: "var(--glass-blur)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--status-error-text)", marginBottom: "10px" }}>
              <AlertTriangle size={18} />
              <h3 id="delete-record-title" style={{ fontSize: "16px", fontWeight: 700 }}>Delete this history item?</h3>
            </div>
            <p id="delete-record-description" style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              The synchronized cloud record below will be permanently removed:
            </p>
            <div style={{ marginTop: "10px", padding: "10px 12px", borderRadius: "var(--radius-control)", border: "1px solid var(--border-subtle)", backgroundColor: "var(--bg-surface-subtle)", fontFamily: "var(--font-mono)", fontSize: "12px", overflowWrap: "anywhere" }}>
              {deleteConfirmItem.standardizedName}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteConfirmItem(null)}
                style={{ padding: "8px 16px", borderRadius: "var(--radius-control)", border: "1px solid var(--border-default)", fontSize: "13px", fontWeight: 600 }}
              >Cancel</button>
              <button
                type="button"
                disabled={deletingId === deleteConfirmItem.cloudId}
                onClick={async () => {
                  if (!deleteConfirmItem.cloudId || !onDeleteCloudRecord) return;
                  setDeletingId(deleteConfirmItem.cloudId);
                  try {
                    await onDeleteCloudRecord(deleteConfirmItem.cloudId);
                    setDeleteConfirmItem(null);
                  } finally {
                    setDeletingId(null);
                  }
                }}
                style={{ padding: "8px 16px", borderRadius: "var(--radius-control)", backgroundColor: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", color: "var(--status-error-text)", fontSize: "13px", fontWeight: 700 }}
              >{deletingId === deleteConfirmItem.cloudId ? "Deleting…" : "Delete"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Responsive layout styles */}
      <style>{`
        @media (max-width: 1023px) {
          .history-grid-row {
            grid-template-columns: 1fr !important;
            gap: 8px !important;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          * { animation: none !important; transition: none !important; }
        }
      `}</style>
    </div>
  );
};

export default HistoryView;
