import React, { useState, useRef } from "react";
import { validateLocalPlate } from "../services/api";
import { ValidationResult } from "../../../src/engine";
import { ToolHeader } from "./ToolHeader";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  X,
  FileCheck2,
  Info,
  Sparkles,
  Check
} from "lucide-react";

const VALIDATOR_EXAMPLES = [
  { name: "ticket_train_ENG_2026_11_24.pdf", isValid: true, label: "Valid example" },
  { name: "train-ticket-2026.pdf", isValid: false, label: "Invalid example" },
];

export const ValidationInterface: React.FC = () => {
  const [inputName, setInputName] = useState("");
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [hasAttempted, setHasAttempted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  const handleValidate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputName.trim();
    if (!trimmed) {
      setResult(null);
      setHasAttempted(false);
      inputRef.current?.focus();
      return;
    }

    const res = validateLocalPlate(trimmed);
    setResult(res);
    setHasAttempted(true);

    setTimeout(() => {
      summaryRef.current?.focus();
    }, 50);
  };

  const handleClear = () => {
    setInputName("");
    setResult(null);
    setHasAttempted(false);
    inputRef.current?.focus();
  };

  const handleChipClick = (example: string) => {
    setInputName(example);
    setHasAttempted(true);
    const res = validateLocalPlate(example);
    setResult(res);
    setTimeout(() => {
      summaryRef.current?.focus();
    }, 50);
  };

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Shared Tool Header */}
      <ToolHeader
        icon={<ShieldCheck size={28} />}
        iconBg="rgba(13, 148, 136, 0.12)"
        iconColor="var(--accent-teal)"
        title="Format Validator"
        subtitle="Verify calendar dates, naming segments, and compliance with Spec 3.0"
      />

      {/* "How it works" Glass Card with 3 Columns */}
      <div
        className="glass-panel explainer-3col"
        style={{
          padding: "24px",
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "20px",
          backgroundColor: "rgba(255, 255, 255, 0.72)",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
            <FileCheck2 size={16} color="var(--accent-teal)" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              What it does
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            Checks a candidate filename against Spec 3.0 standards and highlights which rules fail.
          </p>
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
            <Info size={16} color="#0284C7" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              Why you'd use it
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            Use it before sharing or archiving files to ensure predictable sorting and searchability.
          </p>
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
            <Sparkles size={16} color="#7C3AED" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              How to use
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            1. Paste a filename. 2. Press Validate. 3. Fix any flagged rules or segment errors.
          </p>
        </div>
      </div>

      {/* Input Form Card */}
      <div
        className="glass-panel"
        style={{
          padding: "24px",
          backgroundColor: "#FFFFFF",
          borderRadius: "var(--radius-panel)",
          boxShadow: "var(--shadow-soft)",
        }}
      >
        <form onSubmit={handleValidate}>
          <label
            htmlFor="validator-input"
            style={{
              display: "block",
              fontSize: "14px",
              fontWeight: 600,
              color: "var(--text-primary)",
              marginBottom: "8px",
            }}
          >
            Enter Filename to Validate Against Spec 3.0
          </label>

          <div
            className="input-button-row"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div style={{ position: "relative", flex: 1 }}>
              <input
                id="validator-input"
                ref={inputRef}
                type="text"
                value={inputName}
                onChange={(e) => {
                  setInputName(e.target.value);
                  setHasAttempted(false);
                }}
                placeholder="ticket_train_ENG_2026_11_24.pdf"
                style={{
                  width: "100%",
                  minHeight: "52px",
                  borderRadius: "12px",
                  backgroundColor: "var(--surface-neutral)",
                  border: "1.5px solid var(--border-default)",
                  padding: inputName ? "0 40px 0 16px" : "0 16px",
                  fontSize: "15px",
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-primary)",
                  outline: "none",
                  transition: "all var(--transition-fast)",
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "var(--accent-teal)";
                  e.target.style.boxShadow = "0 0 0 3px rgba(13, 148, 136, 0.25)";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "var(--border-default)";
                  e.target.style.boxShadow = "none";
                }}
              />

              {inputName && (
                <button
                  type="button"
                  onClick={handleClear}
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    padding: "6px",
                    color: "var(--text-muted)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  title="Clear input"
                  aria-label="Clear input"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="validator-submit-btn"
              style={{
                minHeight: "52px",
                padding: "0 24px",
                backgroundColor: "var(--accent-teal)",
                color: "#FFFFFF",
                borderRadius: "var(--radius-control)",
                fontSize: "14.5px",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 2px 8px rgba(13, 148, 136, 0.3)",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <span>Validate</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>

        {/* Example Chips (1 Valid + 1 Invalid) */}
        <div style={{ marginTop: "16px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
            Test examples:
          </span>
          {VALIDATOR_EXAMPLES.map((ex) => (
            <button
              key={ex.name}
              type="button"
              onClick={() => handleChipClick(ex.name)}
              style={{
                padding: "5px 12px",
                borderRadius: "var(--radius-pill)",
                backgroundColor: ex.isValid ? "rgba(13, 148, 136, 0.08)" : "rgba(239, 68, 68, 0.08)",
                border: `1px solid ${ex.isValid ? "rgba(13, 148, 136, 0.25)" : "rgba(239, 68, 68, 0.25)"}`,
                color: ex.isValid ? "var(--accent-teal)" : "var(--status-error-text)",
                fontSize: "12px",
                fontFamily: "var(--font-mono)",
                cursor: "pointer",
                transition: "all var(--transition-fast)",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: "10.5px", textTransform: "uppercase" }}>
                {ex.isValid ? "Valid" : "Invalid"}
              </span>
              <span>{ex.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Results Area with aria-live="polite" */}
      <div aria-live="polite" style={{ width: "100%" }}>
        {/* Empty State */}
        {!hasAttempted && (
          <div
            className="glass-panel"
            style={{
              padding: "40px 24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                backgroundColor: "rgba(13, 148, 136, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--accent-teal)",
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>
              Results appear here
            </h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", maxWidth: "420px" }}>
              Enter a candidate filename above or test with an example chip to verify compliance against Spec 3.0 rules.
            </p>
          </div>
        )}

        {/* Validation Result */}
        {hasAttempted && result && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              outline: "none",
            }}
          >
            {result.isValid ? (
              /* Success State */
              <div
                style={{
                  padding: "20px 24px",
                  borderRadius: "var(--radius-card)",
                  border: "1px solid var(--status-success-border)",
                  backgroundColor: "var(--status-success-bg)",
                  color: "var(--status-success-text)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <h3 style={{ fontSize: "16px", fontWeight: 700 }}>
                      Valid: follows Spec 3.0
                    </h3>
                    <p style={{ fontSize: "13px", opacity: 0.9, marginTop: "2px" }}>
                      Filename conforms strictly to all required OpenPlate taxonomy and format rules.
                    </p>
                  </div>
                </div>

                {/* Rules Passed List */}
                <div
                  style={{
                    marginTop: "6px",
                    padding: "12px 16px",
                    backgroundColor: "var(--surface-neutral)",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid rgba(16, 185, 129, 0.2)",
                    fontSize: "12.5px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                    <Check size={14} />
                    <span>Valid segment structure: &lt;category&gt;_&lt;title&gt;_&lt;LANG&gt;_&lt;YYYY_MM_DD&gt;.&lt;ext&gt;</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                    <Check size={14} />
                    <span>3-letter uppercase language code positioned before date</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                    <Check size={14} />
                    <span>Strict calendar date validation (leap year &amp; month bounds verified)</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600 }}>
                    <Check size={14} />
                    <span>Alphanumeric lowercase extension preceded by dot</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Error State */
              <div
                style={{
                  padding: "20px 24px",
                  borderRadius: "var(--radius-card)",
                  border: "1px solid var(--status-error-border)",
                  backgroundColor: "var(--status-error-bg)",
                  color: "var(--status-error-text)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <h3 style={{ fontSize: "16px", fontWeight: 700 }}>
                      Invalid OpenPlate Filename ({result.errors.length} {result.errors.length === 1 ? "rule flagged" : "rules flagged"})
                    </h3>
                    <p style={{ fontSize: "13px", opacity: 0.9, marginTop: "2px" }}>
                      Does not meet the requirements of Spec 3.0. Review the error details below.
                    </p>
                  </div>
                </div>

                <ul style={{ paddingLeft: "24px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px" }}>
                  {result.errors.map((err, idx) => (
                    <li key={idx} style={{ lineHeight: 1.5, fontWeight: 500 }}>
                      {err}
                    </li>
                  ))}
                </ul>

                <div
                  style={{
                    padding: "10px 14px",
                    backgroundColor: "rgba(255, 255, 255, 0.6)",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid rgba(239, 68, 68, 0.2)",
                    fontSize: "12.5px",
                  }}
                >
                  <strong style={{ color: "var(--text-primary)" }}>How to fix:</strong> Ensure name follows{" "}
                  <code style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                    &lt;category&gt;_&lt;title&gt;_&lt;LANG&gt;_&lt;YYYY_MM_DD&gt;.&lt;ext&gt;
                  </code>{" "}
                  using underscores between segments and a valid calendar date.
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Responsive layout styles */}
      <style>{`
        @media (max-width: 768px) {
          .explainer-3col {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 560px) {
          .input-button-row {
            flex-direction: column !important;
            align-items: stretch !important;
          }
          .validator-submit-btn {
            width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ValidationInterface;
