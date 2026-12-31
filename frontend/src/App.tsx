import React, { useState, useEffect } from "react";
import { Sidebar, NavItem } from "./components/Sidebar";
import { Header } from "./components/Header";
import { FilenameForm } from "./components/FilenameForm";
import { StructuredInputForm } from "./components/StructuredInputForm";
import { ResultCard } from "./components/ResultCard";
import { FileUploader } from "./components/FileUploader";
import { DecodingInterface } from "./components/DecodingInterface";
import { ValidationInterface } from "./components/ValidationInterface";
import { HistoryView } from "./components/HistoryView";
import { OverviewView } from "./components/OverviewView";
import { TransformationFlowGraphic } from "./components/TransformationFlowGraphic";
import { RecentFilesPanel } from "./components/RecentFilesPanel";
import { SettingsView } from "./components/SettingsView";
import { DocsModal } from "./components/DocsModal";
import { AuthModal } from "./components/AuthModal";
import { AccountDashboardModal } from "./components/AccountDashboardModal";
import {
  createPlate,
  generateLocalPlate,
  getCurrentUser,
  addCloudHistoryRecord,
  getCloudHistory,
  deleteCloudHistoryRecord,
  clearCloudHistory,
  exportCloudHistory,
  ApiError,
} from "./services/api";
import { loadLocalHistory, saveLocalHistory, clearLocalHistory } from "./services/localHistory";
import { SessionPlateRecord, SelectedFileItem, UserProfile, CloudHistoryRecord } from "./types/plate";
import { deriveSyncStatus, executeDeduplicatedSync, getStoredLastSyncTime } from "./services/syncManager";
import { StructuredPlateInput } from "../../src/engine";
import { Play, AlertCircle } from "lucide-react";

type GenerationMode = "freeText" | "structured";

export const App: React.FC = () => {
  // Mobile drawer state
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Desktop sidebar collapsed preference (persisted in localStorage)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("openplate_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("openplate_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Start with the original product overview; the main CTA opens Rename Files.
  const [activeNav, setActiveNav] = useState<NavItem>("overview");
  const [generationMode, setGenerationMode] = useState<GenerationMode>("freeText");
  const [recentRecords, setRecentRecords] = useState<SessionPlateRecord[]>(() => loadLocalHistory());
  const [currentManualResult, setCurrentManualResult] = useState<SessionPlateRecord | null>(null);
  const [isManualLoading, setIsManualLoading] = useState(false);
  const [manualErrorMessage, setManualErrorMessage] = useState<string | null>(null);
  const [showDocs, setShowDocs] = useState(false);

  // Recent files right panel docking state (persisted)
  const [isRecentPanelOpen, setIsRecentPanelOpen] = useState<boolean>(() => {
    try {
      const stored = window.localStorage.getItem("openplate_recent_panel_docked");
      if (stored !== null) return stored === "true";
      return typeof window !== "undefined" ? window.innerWidth >= 1280 : true;
    } catch {
      return true;
    }
  });

  const handleToggleRecentPanel = () => {
    setIsRecentPanelOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("openplate_recent_panel_docked", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Phase 4: Account & Auth State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  // Cloud history and sync state
  const [cloudRecords, setCloudRecords] = useState<CloudHistoryRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<Error | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => getStoredLastSyncTime());

  // Clean up any legacy dark theme preference (owner-approved clean light theme)
  useEffect(() => {
    try {
      window.localStorage.removeItem("openplate_theme");
      document.documentElement.removeAttribute("data-theme");
    } catch {
      // ignore
    }
  }, []);

  // Restore authenticated session on mount (Tasks 4.1 & 4.6)
  useEffect(() => {
    getCurrentUser()
      .then((data) => {
        if (data && data.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch cloud history whenever authenticated user changes
  useEffect(() => {
    if (currentUser) {
      getCloudHistory({ limit: 100 })
        .then((res) => {
          setCloudRecords(res.records || []);
          setSyncError(null);
        })
        .catch((err) => {
          setSyncError(err instanceof Error ? err : new Error(String(err)));
        });
    } else {
      setCloudRecords([]);
      setSyncError(null);
    }
  }, [currentUser]);

  // Derived truthful sync status
  const syncStatus = deriveSyncStatus({
    user: currentUser,
    localRecords: recentRecords,
    cloudRecords,
    isSyncing,
    lastSyncedAt,
    syncError,
  });

  const handleSync = async () => {
    if (!currentUser || isSyncing) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await executeDeduplicatedSync(recentRecords, cloudRecords);
      setCloudRecords(res.updatedCloudRecords);
      setLastSyncedAt(res.syncedAt);
    } catch (err: unknown) {
      setSyncError(err instanceof Error ? err : new Error("Sync failed. Please retry."));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteCloudRecord = async (id: string) => {
    try {
      await deleteCloudHistoryRecord(id);
      setCloudRecords((prev) => prev.filter((r) => r.id !== id));
    } catch {
      // ignore
    }
  };

  const handleClearCloudHistory = async () => {
    try {
      await clearCloudHistory();
      setCloudRecords([]);
    } catch {
      // ignore
    }
  };

  const handleExportCloud = async (format: "json" | "csv" = "json") => {
    await exportCloudHistory(format);
  };

  const handleSignOut = () => {
    setCurrentUser(null);
    setCloudRecords([]);
    setSyncError(null);
  };

  const handleUserUpdated = (updatedUser: UserProfile) => {
    setCurrentUser(updatedUser);
  };

  // Sync recentRecords to localStorage whenever updated
  const updateRecords = (updater: (prev: SessionPlateRecord[]) => SessionPlateRecord[]) => {
    setRecentRecords((prev) => {
      const next = updater(prev);
      saveLocalHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    clearLocalHistory();
    setRecentRecords([]);
  };

  // Selected files for batch processing
  const [selectedFiles, setSelectedFiles] = useState<SelectedFileItem[]>([]);
  const [isProcessingAny, setIsProcessingAny] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Single Manual Filename Standardization (Free-Text)
  // ---------------------------------------------------------------------------
  const handleSubmitFilename = async (fileName: string) => {
    setIsManualLoading(true);
    setManualErrorMessage(null);

    try {
      // Generate trace locally using the shared naming engine
      const { trace } = generateLocalPlate(fileName);

      let recordId: string = "";
      let finalGeneratedName: string = trace.generatedName;

      try {
        const response = await createPlate(fileName);
        recordId = response.id;
        finalGeneratedName = response.generatedName;
      } catch (apiErr) {
        // Local-first fallback if backend unreachable
        recordId = `local-${Date.now()}`;
      }

      const newRecord: SessionPlateRecord = {
        id: recordId,
        rawName: fileName,
        generatedName: finalGeneratedName,
        createdAt: new Date().toISOString(),
        trace,
      };

      setCurrentManualResult(newRecord);
      updateRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);

      // If user is authenticated, sync new plate to account cloud history
      if (currentUser) {
        addCloudHistoryRecord({
          rawName: fileName,
          standardizedName: finalGeneratedName,
          isCanonical: true,
        }).catch(() => {});
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.statusCode === 400) {
          setManualErrorMessage(err.message || "Invalid filename. Please provide a valid file name.");
        } else if (err.statusCode === 404) {
          setManualErrorMessage("Requested resource was not found.");
        } else if (err.statusCode === 500) {
          setManualErrorMessage("Server error while standardizing filename. Please retry.");
        } else {
          setManualErrorMessage(err.message);
        }
      } else if (err instanceof Error) {
        setManualErrorMessage(err.message);
      } else {
        setManualErrorMessage("An unexpected error occurred while communicating with the server.");
      }
    } finally {
      setIsManualLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Structured Input Filename Standardization
  // ---------------------------------------------------------------------------
  const handleSubmitStructured = (structuredInput: StructuredPlateInput) => {
    setIsManualLoading(true);
    setManualErrorMessage(null);

    try {
      const { generatedName, trace } = generateLocalPlate(structuredInput);
      const descriptorText =
        `${structuredInput.category || ""} ${structuredInput.title || structuredInput.description || ""}`.trim();
      const rawDescriptor = descriptorText + (structuredInput.extension ? `.${structuredInput.extension}` : "");

      const newRecord: SessionPlateRecord = {
        id: `struct-${Date.now()}`,
        rawName: rawDescriptor || generatedName,
        generatedName,
        createdAt: new Date().toISOString(),
        trace,
      };

      setCurrentManualResult(newRecord);
      updateRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);

      // If user is authenticated, sync new plate to account cloud history
      if (currentUser) {
        addCloudHistoryRecord({
          rawName: rawDescriptor || generatedName,
          standardizedName: generatedName,
          isCanonical: true,
        }).catch(() => {});
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setManualErrorMessage(err.message);
      } else {
        setManualErrorMessage("Failed to generate filename from structured input.");
      }
    } finally {
      setIsManualLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Adding Files via Selector or Drag & Drop
  // ---------------------------------------------------------------------------
  const handleAddFiles = (files: File[]) => {
    if (!files || !Array.isArray(files)) return;
    setDuplicateWarning(null);
    const duplicates: string[] = [];
    const newItems: SelectedFileItem[] = [];

    files.forEach((file) => {
      if (!file || typeof file.name !== "string") return;
      const fileName = file.name;
      const fileSize = typeof file.size === "number" ? file.size : undefined;

      const isDuplicate = selectedFiles.some(
        (item) => item.rawName === fileName && (fileSize === undefined || item.file?.size === fileSize)
      );

      if (isDuplicate) {
        duplicates.push(fileName);
      } else {
        newItems.push({
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          file,
          rawName: fileName,
          status: "ready",
        });
      }
    });

    if (duplicates.length > 0) {
      setDuplicateWarning(
        `Skipped ${duplicates.length} duplicate file${duplicates.length > 1 ? "s" : ""}: ${duplicates.slice(0, 3).join(", ")}${duplicates.length > 3 ? "..." : ""}`
      );
      setTimeout(() => setDuplicateWarning(null), 5000);
    }

    if (newItems.length > 0) {
      setSelectedFiles((prev) => [...newItems, ...prev]);
    }
  };

  const handleRemoveFile = (itemId: string) => {
    setSelectedFiles((prev) => prev.filter((item) => item.id !== itemId));
  };

  // ---------------------------------------------------------------------------
  // Individual File Standardization
  // ---------------------------------------------------------------------------
  const processSingleFile = async (item: SelectedFileItem) => {
    setSelectedFiles((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, status: "processing", error: undefined } : f))
    );

    try {
      const { trace } = generateLocalPlate(item.rawName);

      let recordId: string = "";
      let generatedName: string = trace.generatedName;

      try {
        const response = await createPlate(item.rawName);
        recordId = response.id;
        generatedName = response.generatedName;
      } catch {
        recordId = `local-${Date.now()}`;
      }

      const newRecord: SessionPlateRecord = {
        id: recordId,
        rawName: item.rawName,
        generatedName,
        createdAt: new Date().toISOString(),
        trace,
      };

      updateRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== newRecord.id)]);

      if (currentUser) {
        addCloudHistoryRecord({
          rawName: item.rawName,
          standardizedName: generatedName,
          isCanonical: true,
        }).catch(() => {});
      }

      setSelectedFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: "success",
                generatedName,
                recordId,
                trace,
              }
            : f
        )
      );
    } catch (err: unknown) {
      let friendlyError = "Failed to standardize file.";
      if (err instanceof ApiError) {
        if (err.statusCode === 400) {
          friendlyError = err.message || "Invalid filename.";
        } else if (err.statusCode === 500) {
          friendlyError = "Server error occurred. Please try again.";
        } else {
          friendlyError = err.message;
        }
      } else if (err instanceof Error) {
        friendlyError = err.message;
      }

      setSelectedFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: "error",
                error: friendlyError,
              }
            : f
        )
      );
    }
  };

  const handleStandardizeRemaining = async () => {
    const uncompleted = selectedFiles.filter((f) => f.status === "ready" || f.status === "error");
    if (uncompleted.length === 0) return;

    setIsProcessingAny(true);
    for (const item of uncompleted) {
      await processSingleFile(item);
    }
    setIsProcessingAny(false);
  };

  const handleSelectRecord = (record: SessionPlateRecord) => {
    setCurrentManualResult(record);
    setManualErrorMessage(null);
    setActiveNav("generate");
    if (window.innerWidth <= 768) {
      setMobileDrawerOpen(false);
    }
  };

  const readyOrErrorCount = selectedFiles.filter((f) => f.status === "ready" || f.status === "error").length;
  const showRecentPanel = activeNav === "generate" || activeNav === "decode" || activeNav === "validate";

  return (
    <div className="app-shell">
      {/* Modern Collapsible Sidebar */}
      <Sidebar
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        activeNav={activeNav}
        onSelectNav={(nav) => setActiveNav(nav)}
        recentCount={recentRecords.length}
        user={currentUser}
        syncStatusLabel={syncStatus.label}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenAccount={() => setIsAccountModalOpen(true)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      {/* Main Viewport (Independent Scrolling Area) */}
      <div className="main-viewport">
        <Header
          onToggleSidebar={() => setMobileDrawerOpen((prev) => !prev)}
          onOpenDocs={() => setShowDocs(true)}
          activeNav={activeNav}
          isRecentPanelOpen={isRecentPanelOpen}
          onToggleRecentPanel={handleToggleRecentPanel}
          recentCount={recentRecords.length}
        />

        <div className="workspace-content" key={activeNav}>
          <main className="workspace-area">
            {/* ================================================================
                VIEW: OVERVIEW
               ================================================================ */}
            {activeNav === "overview" && (
              <OverviewView
                onNavigate={(destination) => setActiveNav(destination)}
                onOpenDocs={() => setShowDocs(true)}
              />
            )}

            {/* ================================================================
                VIEW: RENAME FILES (Standardizer)
               ================================================================ */}
            {activeNav === "generate" && (
              <div className="rename-workflow" style={{ width: "100%", maxWidth: "1024px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>
                <div className="rename-workflow-heading">
                  <h1 className="page-heading-title rename-workflow-title">
                    Rename your <span className="gradient-phrase">files.</span>
                  </h1>
                  <p className="page-heading-subtitle" style={{ marginTop: "6px" }}>
                    Generate consistent, standardized filenames using OpenPlate Spec 3.0.
                  </p>
                </div>

                {/* Batch upload stays available as a secondary workflow. */}
                <section className="batch-rename-section" aria-labelledby="batch-rename-heading" style={{ width: "100%" }}>
                  <div className="batch-rename-heading">
                    <h2 id="batch-rename-heading">Rename multiple files</h2>
                    <p>Upload files to generate standardized names in one pass.</p>
                  </div>
                  <FileUploader
                    onAddFiles={handleAddFiles}
                    disabled={isProcessingAny}
                    selectedCount={selectedFiles.length}
                  />

                  {/* Duplicate warning notification */}
                  {duplicateWarning && (
                    <div
                      style={{
                        width: "100%",
                        marginTop: "12px",
                        padding: "10px 14px",
                        backgroundColor: "var(--status-warning-bg)",
                        border: "1px solid var(--status-warning-border)",
                        borderRadius: "var(--radius-sm)",
                        color: "var(--status-warning-text)",
                        fontSize: "12.5px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <AlertCircle size={14} style={{ flexShrink: 0 }} />
                      <span>{duplicateWarning}</span>
                    </div>
                  )}

                  {/* Multiple Selected Files Header / Bulk Action Bar */}
                  {selectedFiles.length > 0 && (
                    <div
                      className="selected-files-toolbar"
                      style={{
                        width: "100%",
                        marginTop: "16px",
                        padding: "14px 18px",
                        backgroundColor: "rgba(255, 255, 255, 0.8)",
                        border: "1px solid var(--border-default)",
                        borderRadius: "var(--radius-card)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        boxShadow: "var(--shadow-soft)",
                      }}
                    >
                      <div className="selected-files-summary" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
                          Selected Files ({selectedFiles.length})
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                          Individual standardized output &amp; download
                        </span>
                      </div>

                      {readyOrErrorCount > 1 && (
                        <button
                          onClick={handleStandardizeRemaining}
                          disabled={isProcessingAny}
                          style={{
                            padding: "8px 16px",
                            backgroundColor: isProcessingAny ? "var(--text-muted)" : "var(--accent-teal)",
                            color: "#FFFFFF",
                            borderRadius: "var(--radius-control)",
                            fontSize: "13px",
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: isProcessingAny ? "not-allowed" : "pointer",
                            boxShadow: "0 2px 8px rgba(13, 148, 136, 0.3)",
                            minHeight: "40px",
                          }}
                        >
                          <Play size={13} fill="#FFFFFF" />
                          <span>Standardize All Pending ({readyOrErrorCount})</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Individual Selected File Results */}
                  {selectedFiles.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "14px" }}>
                      {selectedFiles.map((item) => (
                        <ResultCard
                          key={item.id}
                          id={item.recordId}
                          rawName={item.rawName}
                          generatedName={item.generatedName}
                          file={item.file}
                          status={item.status}
                          error={item.error}
                          trace={item.trace}
                          onClear={() => handleRemoveFile(item.id)}
                          onProcess={() => processSingleFile(item)}
                          onRetry={() => processSingleFile(item)}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* 2. Mode Switch: Sliding Thumb with Tablist Semantics */}
                <div className="generation-mode-switch">
                  <div
                    role="tablist"
                    aria-label="Input mode selector"
                    className="generation-mode-tabs"
                    onKeyDown={(e) => {
                      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                        setGenerationMode("structured");
                      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                        setGenerationMode("freeText");
                      }
                    }}
                    style={{
                      position: "relative",
                      display: "inline-flex",
                      backgroundColor: "var(--surface-neutral)",
                      padding: "4px",
                      borderRadius: "var(--radius-pill)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {/* Sliding Thumb (220ms smooth ease) */}
                    <div
                      style={{
                        position: "absolute",
                        top: "4px",
                        bottom: "4px",
                        left: "4px",
                        width: "calc(50% - 4px)",
                        transform: generationMode === "structured" ? "translateX(100%)" : "translateX(0)",
                        transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
                        backgroundColor: "var(--surface-teal)",
                        borderRadius: "var(--radius-pill)",
                        boxShadow: "0 2px 8px rgba(15, 42, 61, 0.12)",
                        zIndex: 0,
                      }}
                    />

                    <button
                      type="button"
                      role="tab"
                      id="tab-free-text"
                      aria-selected={generationMode === "freeText"}
                      aria-controls="panel-free-text"
                      tabIndex={generationMode === "freeText" ? 0 : -1}
                      onClick={() => setGenerationMode("freeText")}
                      style={{
                        position: "relative",
                        zIndex: 1,
                        padding: "8px 22px",
                        borderRadius: "var(--radius-pill)",
                        fontSize: "13.5px",
                        fontWeight: generationMode === "freeText" ? 700 : 500,
                        color: generationMode === "freeText" ? "var(--text-primary)" : "var(--text-secondary)",
                        cursor: "pointer",
                        transition: "color 150ms ease",
                        minHeight: "40px",
                        border: "none",
                        backgroundColor: "transparent",
                      }}
                    >
                      Free-Text Input
                    </button>

                    <button
                      type="button"
                      role="tab"
                      id="tab-structured"
                      aria-selected={generationMode === "structured"}
                      aria-controls="panel-structured"
                      tabIndex={generationMode === "structured" ? 0 : -1}
                      onClick={() => setGenerationMode("structured")}
                      style={{
                        position: "relative",
                        zIndex: 1,
                        padding: "8px 22px",
                        borderRadius: "var(--radius-pill)",
                        fontSize: "13.5px",
                        fontWeight: generationMode === "structured" ? 700 : 500,
                        color: generationMode === "structured" ? "var(--text-primary)" : "var(--text-secondary)",
                        cursor: "pointer",
                        transition: "color 150ms ease",
                        minHeight: "40px",
                        border: "none",
                        backgroundColor: "transparent",
                      }}
                    >
                      Structured Input
                    </button>
                  </div>
                </div>

                {/* 3. Input Cards: Both rendered with state preserved, cross-faded via CSS */}
                <div
                  role="tabpanel"
                  id="panel-free-text"
                  aria-labelledby="tab-free-text"
                  className="generation-input-panel"
                  style={{
                    display: generationMode === "freeText" ? "block" : "none",
                    animation: generationMode === "freeText" ? "pageFadeRise 220ms cubic-bezier(0.22, 1, 0.36, 1)" : "none",
                  }}
                >
                  <FilenameForm
                    onSubmit={handleSubmitFilename}
                    isLoading={isManualLoading}
                    errorMessage={manualErrorMessage}
                    onClearError={() => setManualErrorMessage(null)}
                  />
                </div>

                <div
                  role="tabpanel"
                  id="panel-structured"
                  aria-labelledby="tab-structured"
                  className="generation-input-panel"
                  style={{
                    display: generationMode === "structured" ? "block" : "none",
                    animation: generationMode === "structured" ? "pageFadeRise 220ms cubic-bezier(0.22, 1, 0.36, 1)" : "none",
                  }}
                >
                  <StructuredInputForm
                    onSubmit={handleSubmitStructured}
                    isLoading={isManualLoading}
                  />
                </div>

                {/* 4. Result Card with Compact Collapsible Pipeline */}
                {currentManualResult && (
                  <div className="manual-result-panel" style={{ width: "100%", animation: "pageFadeRise 220ms cubic-bezier(0.22, 1, 0.36, 1)" }}>
                    <ResultCard
                      id={currentManualResult.id}
                      rawName={currentManualResult.rawName}
                      generatedName={currentManualResult.generatedName}
                      trace={currentManualResult.trace}
                      onClear={() => setCurrentManualResult(null)}
                    />
                  </div>
                )}

                {/* If no result yet, display informative compact pipeline labeled "Example" */}
                {!currentManualResult && selectedFiles.length === 0 && (
                  <div className="example-transformation-panel" style={{ width: "100%" }}>
                    <TransformationFlowGraphic
                      isExample={true}
                      collapsible={true}
                      defaultOpen={false}
                    />
                  </div>
                )}
              </div>
            )}

          {/* ================================================================
              VIEW: DECODER
             ================================================================ */}
          {activeNav === "decode" && (
            <div style={{ width: "100%", maxWidth: "840px", margin: "0 auto" }}>
              <DecodingInterface />
            </div>
          )}

          {/* ================================================================
              VIEW: VALIDATOR
             ================================================================ */}
          {activeNav === "validate" && (
            <div style={{ width: "100%", maxWidth: "840px", margin: "0 auto" }}>
              <ValidationInterface />
            </div>
          )}

          {/* ================================================================
              VIEW: HISTORY
             ================================================================ */}
          {activeNav === "history" && (
            <HistoryView
              records={recentRecords}
              cloudRecords={cloudRecords}
              onSelectRecord={handleSelectRecord}
              onClearHistory={handleClearHistory}
              user={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onOpenAccount={() => setIsAccountModalOpen(true)}
              onSync={handleSync}
              isSyncing={isSyncing}
              syncStatus={syncStatus}
              onDeleteCloudRecord={handleDeleteCloudRecord}
              onClearCloudHistory={handleClearCloudHistory}
              onExportCloud={handleExportCloud}
            />
          )}

          {/* ================================================================
              VIEW: SETTINGS
             ================================================================ */}
          {activeNav === "settings" && (
            <SettingsView
              isSidebarCollapsed={isSidebarCollapsed}
              onToggleSidebarCollapse={handleToggleCollapse}
              isRecentPanelOpen={isRecentPanelOpen}
              onToggleRecentPanel={handleToggleRecentPanel}
              records={recentRecords}
              onClearHistory={handleClearHistory}
              user={currentUser}
              syncStatus={syncStatus}
            />
          )}

          </main>
        </div>
      </div>

      {/* Right Recent-Files Panel (Docked at >=1280px or drawer with scrim below) */}
      {showRecentPanel && (
        <RecentFilesPanel
          isOpen={isRecentPanelOpen}
          onClose={() => setIsRecentPanelOpen(false)}
          recentRecords={recentRecords}
          onSelectRecord={handleSelectRecord}
          onClearHistory={handleClearHistory}
        />
      )}

      {/* Documentation Modal */}
      {showDocs && <DocsModal onClose={() => setShowDocs(false)} />}

      {/* Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(loggedInUser) => {
          setCurrentUser(loggedInUser);
        }}
      />

      {/* Account Dashboard & History Sync Modal */}
      {currentUser && (
        <AccountDashboardModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          currentUser={currentUser}
          localRecords={recentRecords}
          cloudRecords={cloudRecords}
          syncStatus={syncStatus}
          onSignOut={handleSignOut}
          onUserUpdated={handleUserUpdated}
          onSync={handleSync}
          isSyncing={isSyncing}
          onOpenHistory={() => setActiveNav("history")}
          onOpenDocs={() => setShowDocs(true)}
          onExport={handleExportCloud}
        />
      )}
    </div>
  );
};

export default App;
