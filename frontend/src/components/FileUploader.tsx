import React, { useRef, useState, useEffect, DragEvent, ChangeEvent } from "react";
import { UploadCloud, FolderPlus, CheckCircle2 } from "lucide-react";

interface FileUploaderProps {
  onAddFiles: (files: File[]) => void;
  disabled?: boolean;
  selectedCount?: number;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onAddFiles,
  disabled = false,
  selectedCount = 0,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Prevent browser window from navigating away on dropped files
  useEffect(() => {
    const preventWindowDrop = (e: globalThis.DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("dragover", preventWindowDrop);
    window.addEventListener("drop", preventWindowDrop);
    return () => {
      window.removeEventListener("dragover", preventWindowDrop);
      window.removeEventListener("drop", preventWindowDrop);
    };
  }, []);

  const handleFiles = (files: FileList | null) => {
    if (!files || disabled) return;
    try {
      const fileArray = Array.from(files);
      if (fileArray.length > 0) {
        onAddFiles(fileArray);
      }
    } catch {
      // ignore
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    try {
      if (e.target.files) {
        handleFiles(e.target.files);
      }
    } finally {
      if (e.target) {
        e.target.value = "";
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer && e.dataTransfer.files) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const openFileDialog = () => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <>
      {/* Hidden file input placed outside the clickable container to prevent event bubbling loops */}
      <input
        type="file"
        multiple
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={handleInputChange}
        onClick={(e) => e.stopPropagation()}
        disabled={disabled}
        aria-hidden="true"
      />

      <div
        role="region"
        aria-label="File drop area"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={openFileDialog}
        style={{
          width: "100%",
          border: `2px dashed ${
            isDragging
              ? "var(--accent-teal)"
              : selectedCount > 0
              ? "rgba(13, 148, 136, 0.45)"
              : "var(--border-default)"
          }`,
          borderRadius: "var(--radius-panel)",
          padding: "24px 20px",
          textAlign: "center",
          cursor: disabled ? "not-allowed" : "pointer",
          backgroundColor: isDragging
            ? "rgba(20, 184, 166, 0.08)"
            : selectedCount > 0
            ? "rgba(236, 253, 245, 0.55)"
            : "var(--surface-teal)",
          backdropFilter: "var(--glass-blur)",
          WebkitBackdropFilter: "var(--glass-blur)",
          boxShadow: isDragging
            ? "0 0 0 4px rgba(20, 184, 166, 0.14), var(--shadow-soft)"
            : "var(--shadow-soft)",
          transition: "all var(--transition-fast)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
        }}
      >
        <div
          style={{
            width: "46px",
            height: "46px",
            borderRadius: "50%",
            backgroundColor: isDragging
              ? "var(--accent-teal)"
              : selectedCount > 0
              ? "var(--accent-teal-soft)"
              : "var(--bg-surface-subtle)",
            color: isDragging ? "#FFFFFF" : "var(--accent-teal)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "all var(--transition-fast)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {selectedCount > 0 && !isDragging ? <CheckCircle2 size={22} /> : <UploadCloud size={22} />}
        </div>

        <div>
          <div style={{ fontSize: "14.5px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "3px" }}>
            {isDragging
              ? "Release to add files"
              : selectedCount > 0
              ? `${selectedCount} ${selectedCount === 1 ? "file" : "files"} selected for standardization`
              : "Drop files here to standardize"}
          </div>
          <div style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
            {selectedCount > 0
              ? "Drop more files or choose additional files to add to the batch"
              : "Select one or multiple local files — names are generated locally and files never leave your device"}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openFileDialog();
          }}
          disabled={disabled}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "7px",
            padding: "8px 16px",
            borderRadius: "var(--radius-control)",
            backgroundColor: "#FFFFFF",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
            fontSize: "13px",
            fontWeight: 600,
            boxShadow: "var(--shadow-soft)",
            cursor: disabled ? "not-allowed" : "pointer",
            minHeight: "38px",
            transition: "all var(--transition-fast)",
          }}
        >
          <FolderPlus size={15} color="var(--accent-teal)" />
          <span>{selectedCount > 0 ? "Choose more files" : "Choose files"}</span>
        </button>
      </div>
    </>
  );
};

export default FileUploader;
