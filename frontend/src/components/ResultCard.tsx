import React, { useState, useEffect } from "react";
import {
  Check,
  Copy,
  Download,
  Trash2,
  RefreshCw,
  AlertCircle,
  FileText,
  FileCheck,
  Loader2,
  Edit2,
  RotateCcw,
} from "lucide-react";
import { ProcessingStatus } from "../types/plate";
import { TransformationInspector } from "./TransformationInspector";
import { TransformationFlowGraphic } from "./TransformationFlowGraphic";
import {
  generateTransformationTrace,
  validateOpenPlateName,
  decodeFileName,
  TransformationTrace,
} from "../../../src/engine";

interface ResultCardProps {
  id?: string;
  rawName: string;
  generatedName?: string;
  file?: File;
  status?: ProcessingStatus;
  error?: string;
  trace?: TransformationTrace;
  onClear?: () => void;
  onRetry?: () => void;
  onProcess?: () => void;
  onDownload?: () => void;
}

export const ResultCard: React.FC<ResultCardProps> = ({
  id: _id,
  rawName,
  generatedName = "",
  file,
  status = "success",
  error,
  trace,
  onClear,
  onRetry,
  onProcess,
  onDownload,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Editable Generated Filename state
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(generatedName);

  // Update editedName when generatedName prop updates
  useEffect(() => {
    setEditedName(generatedName);
    setIsEditing(false);
  }, [generatedName]);

  const activeTrace = trace || (status === "success" && rawName ? generateTransformationTrace(rawName) : undefined);

  // Check if edited name is different from proposed canonical name
  const isCustomized = editedName.trim() !== generatedName.trim();
  const currentDisplayName = isEditing ? editedName : editedName || generatedName;

  // Validate the edited name against standard
  const validation = isCustomized ? validateOpenPlateName(editedName) : null;

  // Parse segments for color-coded rendering
  const decoded = decodeFileName(currentDisplayName);

  const handleCopy = async () => {
    const textToCopy = editedName.trim() || generatedName;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = textToCopy;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {
        // failed
      }
    }
  };

  const triggerDownload = () => {
    if (onDownload) {
      onDownload();
      return;
    }

    if (!file) {
      setDownloadError("Original file contents not in session memory. Re-select the file to download a copy.");
      setTimeout(() => setDownloadError(null), 4000);
      return;
    }

    const downloadTargetName = editedName.trim() || generatedName;
    if (!downloadTargetName) return;

    try {
      const blob = new Blob([file], { type: file.type || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = downloadTargetName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setDownloadSuccess(true);
      setDownloadError(null);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Download failed. Please try again.";
      setDownloadError(msg);
      setTimeout(() => setDownloadError(null), 4000);
    }
  };

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: "var(--bg-card-solid)",
        border: `1px solid ${status === "error" ? "var(--status-error-border)" : "var(--border-default)"}`,
        borderRadius: "var(--radius-panel)",
        padding: "20px 24px",
        boxShadow: "var(--shadow-soft)",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      {/* Top Bar: Status Badge and Actions */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {status === "processing" && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 10px",
                backgroundColor: "rgba(20, 184, 166, 0.12)",
                color: "var(--accent-teal)",
                borderRadius: "var(--radius-pill)",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              <Loader2 size={13} className="spin-animate" />
              <span>Standardizing...</span>
            </span>
          )}

          {status === "success" && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 10px",
                backgroundColor: "var(--status-success-bg)",
                border: "1px solid var(--status-success-border)",
                color: "var(--status-success-text)",
                borderRadius: "var(--radius-pill)",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              <FileCheck size={13} />
              <span>Standardized Result</span>
            </span>
          )}

          {status === "ready" && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 10px",
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-default)",
                color: "var(--text-secondary)",
                borderRadius: "var(--radius-pill)",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              <FileText size={13} />
              <span>Ready</span>
            </span>
          )}

          {status === "error" && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 10px",
                backgroundColor: "var(--status-error-bg)",
                border: "1px solid var(--status-error-border)",
                color: "var(--status-error-text)",
                borderRadius: "var(--radius-pill)",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              <AlertCircle size={13} />
              <span>Failed</span>
            </span>
          )}

          {/* User customization indicator */}
          {status === "success" && isCustomized && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "3px 8px",
                backgroundColor: validation?.isValid ? "rgba(20, 184, 166, 0.12)" : "var(--status-warning-bg)",
                border: `1px solid ${validation?.isValid ? "var(--accent-teal)" : "var(--status-warning-border)"}`,
                color: validation?.isValid ? "var(--text-primary)" : "var(--status-warning-text)",
                borderRadius: "var(--radius-pill)",
                fontSize: "11px",
                fontWeight: 600,
              }}
            >
              <span>User Edited ({validation?.isValid ? "Standard Compliant" : "Custom/Non-canonical"})</span>
            </span>
          )}
        </div>

        {/* Action Controls */}
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {status === "ready" && onProcess && (
            <button
              onClick={onProcess}
              style={{
                padding: "6px 14px",
                backgroundColor: "var(--accent-teal)",
                color: "#FFFFFF",
                borderRadius: "var(--radius-sm)",
                fontSize: "12.5px",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                cursor: "pointer",
                minHeight: "44px",
              }}
              title="Process filename"
            >
              <span>Standardize</span>
            </button>
          )}

          {status === "error" && onRetry && (
            <button
              onClick={onRetry}
              style={{
                padding: "6px 14px",
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-default)",
                color: "var(--text-primary)",
                borderRadius: "var(--radius-sm)",
                fontSize: "12px",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                cursor: "pointer",
                minHeight: "44px",
              }}
              title="Retry filename"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          )}

          {onClear && (
            <button
              onClick={onClear}
              style={{
                padding: "8px",
                color: "var(--text-muted)",
                borderRadius: "var(--radius-sm)",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                minWidth: "44px",
                justifyContent: "center",
              }}
              title="Remove item"
              aria-label="Remove item"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Main Filename Display / Editable Input */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "8px" }}>
          <span style={{ fontSize: "12px", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase" }}>
            {status === "success" ? "Standardized Filename" : "Original Filename"}
          </span>
          <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
            Input: <code style={{ fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>{rawName}</code>
          </span>
        </div>

        {status === "success" && generatedName ? (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "var(--bg-surface-subtle)",
                border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-card)",
                padding: "16px 18px",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              {isEditing ? (
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    backgroundColor: "#FFFFFF",
                    border: "2px solid var(--accent-teal)",
                    borderRadius: "var(--radius-control)",
                    padding: "8px 12px",
                    width: "100%",
                    outline: "none",
                    minHeight: "48px",
                  }}
                  autoFocus
                />
              ) : (
                <div
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "20px",
                    fontWeight: 700,
                    lineHeight: 1.4,
                    overflowWrap: "anywhere",
                    wordBreak: "break-word",
                    letterSpacing: "-0.01em",
                    flex: 1,
                    minWidth: "220px",
                  }}
                >
                  {decoded ? (
                    <span>
                      <span style={{ color: "#0D9488" }} title="Category: Document class">
                        {decoded.category}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>_</span>
                      <span style={{ color: "#0284C7" }} title="Title: Clear descriptive words">
                        {decoded.title}
                      </span>
                      {decoded.creatorOrEvent && (
                        <>
                          <span style={{ color: "var(--text-muted)" }}>_</span>
                          <span style={{ color: "#0EA5E9" }} title="Creator / Event">
                            {decoded.creatorOrEvent}
                          </span>
                        </>
                      )}
                      <span style={{ color: "var(--text-muted)" }}>_</span>
                      <span style={{ color: "#7C3AED" }} title="Language: Standard 3-letter code">
                        {decoded.language}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>_</span>
                      <span style={{ color: "#D97706" }} title="Date: YYYY_MM_DD format">
                        {decoded.date?.raw || "YYYY_MM_DD"}
                      </span>
                      <span style={{ color: "#475569" }} title="Extension: Lowercase format">
                        .{decoded.extension}
                      </span>
                    </span>
                  ) : (
                    <span style={{ color: "var(--text-primary)" }}>{currentDisplayName}</span>
                  )}
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                {/* Edit / Done button */}
                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  style={{
                    padding: "8px 12px",
                    backgroundColor: isEditing ? "var(--accent-teal)" : "#FFFFFF",
                    border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-control)",
                    color: isEditing ? "#FFFFFF" : "var(--text-secondary)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    minHeight: "44px",
                  }}
                  title={isEditing ? "Apply edited filename" : "Edit filename"}
                >
                  {isEditing ? (
                    <>
                      <Check size={14} />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <Edit2 size={14} />
                      <span>Edit</span>
                    </>
                  )}
                </button>

                {/* Reset edit button */}
                {isCustomized && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditedName(generatedName);
                      setIsEditing(false);
                    }}
                    style={{
                      padding: "8px 10px",
                      backgroundColor: "#FFFFFF",
                      border: "1px solid var(--border-default)",
                      borderRadius: "var(--radius-control)",
                      color: "var(--text-muted)",
                      display: "inline-flex",
                      alignItems: "center",
                      cursor: "pointer",
                      minHeight: "44px",
                    }}
                    title="Reset to engine proposed name"
                    aria-label="Reset to engine proposed name"
                  >
                    <RotateCcw size={14} />
                  </button>
                )}

                {/* Copy button with "Copied" feedback */}
                <button
                  onClick={handleCopy}
                  style={{
                    padding: "8px 14px",
                    backgroundColor: copied ? "var(--status-success-bg)" : "var(--accent-teal)",
                    border: copied ? "1px solid var(--status-success-border)" : "1px solid var(--accent-teal)",
                    borderRadius: "var(--radius-control)",
                    color: copied ? "var(--status-success-text)" : "#FFFFFF",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "13px",
                    fontWeight: 600,
                    boxShadow: "0 2px 8px rgba(13, 148, 136, 0.25)",
                    transition: "all var(--transition-fast)",
                    cursor: "pointer",
                    minHeight: "44px",
                  }}
                  aria-label="Copy filename"
                >
                  {copied ? (
                    <>
                      <Check size={14} />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                {/* Download button */}
                <button
                  onClick={triggerDownload}
                  style={{
                    padding: "8px 14px",
                    backgroundColor: downloadSuccess ? "var(--status-success-bg)" : "#FFFFFF",
                    border: downloadSuccess ? "1px solid var(--status-success-border)" : "1px solid var(--border-default)",
                    borderRadius: "var(--radius-control)",
                    color: downloadSuccess ? "var(--status-success-text)" : "var(--text-primary)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "13px",
                    fontWeight: 600,
                    boxShadow: "var(--shadow-soft)",
                    transition: "all var(--transition-fast)",
                    cursor: "pointer",
                    minHeight: "44px",
                  }}
                  title={file ? "Download renamed copy" : "Download file copy"}
                  aria-label="Download renamed file"
                >
                  {downloadSuccess ? (
                    <>
                      <Check size={14} />
                      <span>Downloaded</span>
                    </>
                  ) : (
                    <>
                      <Download size={14} />
                      <span>Download</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Note when edited: show original proposal */}
            {isCustomized && (
              <div style={{ marginTop: "8px", fontSize: "12px", color: "var(--text-secondary)", display: "flex", gap: "6px" }}>
                <span style={{ color: "var(--text-muted)" }}>Engine Proposal:</span>
                <code style={{ fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>{generatedName}</code>
              </div>
            )}
          </div>
        ) : (
          <div
            style={{
              padding: "16px 18px",
              backgroundColor: "var(--bg-surface-subtle)",
              border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-card)",
              fontFamily: "var(--font-mono)",
              fontSize: "15px",
              color: status === "error" ? "var(--status-error-text)" : "var(--text-secondary)",
              overflowWrap: "anywhere",
            }}
          >
            {status === "error" ? error || "Error occurred during filename standardization" : rawName}
          </div>
        )}

        {/* Download notification / errors */}
        {downloadError && (
          <div
            style={{
              marginTop: "8px",
              padding: "8px 12px",
              backgroundColor: "var(--status-error-bg)",
              border: "1px solid var(--status-error-border)",
              borderRadius: "var(--radius-sm)",
              color: "var(--status-error-text)",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <AlertCircle size={14} />
            <span>{downloadError}</span>
          </div>
        )}
      </div>

      {/* Embedded Collapsible Pipeline Breakdown (Bound to Real Current Input and Result) */}
      {status === "success" && generatedName && (
        <div style={{ marginTop: "4px" }}>
          <TransformationFlowGraphic
            inputName={rawName}
            resultName={generatedName}
            category={decoded?.category}
            title={decoded?.title}
            language={decoded?.language}
            date={decoded?.date?.raw}
            isExample={false}
            collapsible={true}
            defaultOpen={false}
          />
        </div>
      )}

      {/* Trace Inspector (when available) */}
      {status === "success" && activeTrace && (
        <TransformationInspector trace={activeTrace} />
      )}
    </div>
  );
};

export default ResultCard;
