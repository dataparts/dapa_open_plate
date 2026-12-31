import React, { useState, useRef, useEffect } from "react";
import { ArrowRight, Loader2, AlertCircle } from "lucide-react";

interface FilenameFormProps {
  onSubmit: (fileName: string) => Promise<void>;
  isLoading: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  // Optional controlled input state to preserve text across mode toggles
  value?: string;
  onValueChange?: (val: string) => void;
}

const EXAMPLE_FILENAMES = [
  "train_ticket.pdf",
  "invoice_acme.pdf",
  "quarterly_report.pdf",
  "audio_lecture.mp3",
  "google chrome passwords.csv",
];

export const FilenameForm: React.FC<FilenameFormProps> = ({
  onSubmit,
  isLoading,
  errorMessage,
  onClearError,
  value,
  onValueChange,
}) => {
  const [internalVal, setInternalVal] = useState(value || "");
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value !== undefined && value !== internalVal) {
      setInternalVal(value);
    }
  }, [value]);

  const currentVal = value !== undefined ? value : internalVal;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setInternalVal(newVal);
    onValueChange?.(newVal);
    if (validationError) {
      setValidationError(null);
    }
    if (errorMessage) {
      onClearError();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmed = currentVal.trim();
    if (!trimmed) {
      setValidationError("Please enter a filename to standardize.");
      inputRef.current?.focus();
      return;
    }

    if (/[/\\?%*:|"<>]/g.test(trimmed)) {
      setValidationError("Filename contains invalid characters (/ \\ ? % * : | \" < >). Please remove them.");
      inputRef.current?.focus();
      return;
    }

    setValidationError(null);
    onClearError();
    await onSubmit(trimmed);
  };

  const handleChipClick = (example: string) => {
    setInternalVal(example);
    onValueChange?.(example);
    setValidationError(null);
    onClearError();
    inputRef.current?.focus();
  };

  const activeError = validationError || errorMessage;

  return (
    <div style={{ width: "100%" }}>
      <div style={{ marginBottom: "9px" }}>
        <label
          htmlFor="original-filename-input"
          style={{ display: "block", fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}
        >
          Original filename
        </label>
        <p style={{ marginTop: "3px", fontSize: "12.5px", color: "var(--text-secondary)" }}>
          Enter the current filename, including its extension.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`free-text-form ${activeError ? "has-error" : ""}`}
        style={{
          backgroundColor: "var(--surface-neutral)",
          border: `1.5px solid ${activeError ? "var(--status-error-border)" : "var(--border-default)"}`,
          borderRadius: "var(--radius-panel)",
          padding: "6px 8px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          boxShadow: activeError ? "0 0 0 3px rgba(239, 68, 68, 0.15)" : "var(--shadow-soft)",
          transition: "all var(--transition-fast)",
        }}
      >
        <input
          ref={inputRef}
          id="original-filename-input"
          type="text"
          value={currentVal}
          onChange={handleInputChange}
          placeholder="Enter a filename, e.g. bank_statement.pdf"
          disabled={isLoading}
          style={{
            flex: 1,
            backgroundColor: "transparent",
            border: "none",
            outline: "none",
            fontSize: "16px",
            fontFamily: "var(--font-sans)",
            color: "var(--text-primary)",
            minHeight: "42px",
            padding: "0 12px",
            width: "100%",
          }}
          aria-label="Original filename"
          aria-invalid={!!activeError}
          aria-describedby={activeError ? "free-text-error" : undefined}
        />

        <button
          type="submit"
          disabled={isLoading || !currentVal.trim()}
          className="free-text-submit-btn"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            minHeight: "42px",
            padding: "0 20px",
            backgroundColor: "var(--accent-teal)",
            color: "#FFFFFF",
            borderRadius: "var(--radius-control)",
            fontSize: "14px",
            fontWeight: 600,
            boxShadow: "0 2px 10px rgba(13, 148, 136, 0.3)",
            cursor: isLoading || !currentVal.trim() ? "not-allowed" : "pointer",
            opacity: isLoading || !currentVal.trim() ? 0.6 : 1,
            transition: "all var(--transition-fast)",
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            if (!isLoading && currentVal.trim()) {
              e.currentTarget.style.backgroundColor = "var(--accent-teal-bright)";
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "var(--accent-teal)";
          }}
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="spin-animate" />
              <span>Standardizing...</span>
            </>
          ) : (
            <>
              <span>Generate filename</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>

      {/* Error Message */}
      {activeError && (
        <div
          id="free-text-error"
          role="alert"
          style={{
            marginTop: "10px",
            padding: "10px 14px",
            backgroundColor: "var(--status-error-bg)",
            border: "1px solid var(--status-error-border)",
            borderRadius: "var(--radius-control)",
            color: "var(--status-error-text)",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{activeError}</span>
        </div>
      )}

      {/* Try an Example Chips (One balanced wrapping row) */}
      <div
        style={{
          marginTop: "16px",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 600,
            color: "var(--text-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
          }}
        >
          Try an example:
        </span>
        {EXAMPLE_FILENAMES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => handleChipClick(example)}
            style={{
              padding: "5px 12px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: "var(--surface-neutral)",
              border: "1px solid var(--border-default)",
              color: "var(--text-secondary)",
              fontSize: "12.5px",
              fontFamily: "var(--font-mono)",
              cursor: "pointer",
              transition: "all var(--transition-fast)",
              boxShadow: "var(--shadow-soft)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "var(--accent-teal)";
              e.currentTarget.style.color = "var(--accent-teal)";
              e.currentTarget.style.backgroundColor = "#FFFFFF";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "var(--border-default)";
              e.currentTarget.style.color = "var(--text-secondary)";
              e.currentTarget.style.backgroundColor = "var(--surface-neutral)";
            }}
          >
            {example}
          </button>
        ))}
      </div>

      {/* Responsive layout: Stacks below 640px */}
      <style>{`
        @media (max-width: 639px) {
          .free-text-form {
            flex-direction: column !important;
            align-items: stretch !important;
            padding: 8px !important;
          }
          .free-text-submit-btn {
            width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
};

export default FilenameForm;
