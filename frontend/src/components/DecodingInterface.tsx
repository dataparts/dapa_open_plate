import React, { useState, useRef } from "react";
import { decodeLocalPlate } from "../services/api";
import { DecodedPlateName } from "../../../src/engine";
import { ToolHeader } from "./ToolHeader";
import {
  Binary,
  CheckCircle2,
  XCircle,
  ArrowRight,
  X,
  FileSearch,
  Sparkles,
  Info
} from "lucide-react";

const DECODER_EXAMPLES = [
  "ticket_train_ENG_2026_11_24.pdf",
];

export const DecodingInterface: React.FC = () => {
  const [inputName, setInputName] = useState("");
  const [decoded, setDecoded] = useState<DecodedPlateName | null>(null);
  const [hasAttempted, setHasAttempted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  const handleDecode = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputName.trim();
    if (!trimmed) {
      setDecoded(null);
      setHasAttempted(false);
      inputRef.current?.focus();
      return;
    }

    const result = decodeLocalPlate(trimmed);
    setDecoded(result);
    setHasAttempted(true);

    setTimeout(() => {
      summaryRef.current?.focus();
    }, 50);
  };

  const handleClear = () => {
    setInputName("");
    setDecoded(null);
    setHasAttempted(false);
    inputRef.current?.focus();
  };

  const handleChipClick = (example: string) => {
    setInputName(example);
    setHasAttempted(true);
    const result = decodeLocalPlate(example);
    setDecoded(result);
    setTimeout(() => {
      summaryRef.current?.focus();
    }, 50);
  };

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Shared Tool Header */}
      <ToolHeader
        icon={<Binary size={28} />}
        iconBg="rgba(2, 132, 199, 0.12)"
        iconColor="#0284C7"
        title="Filename Decoder"
        subtitle="Deconstruct and inspect components of any standardized OpenPlate filename"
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
            <FileSearch size={16} color="#0284C7" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              What it does
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            Splits an OpenPlate filename into category, title, language, date, and extension.
          </p>
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
            <Info size={16} color="var(--accent-teal)" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>
              Why you'd use it
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>
            Use it to check what a name encodes or audit files others named to confirm accuracy.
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
            1. Paste a filename. 2. Press Decode. 3. Read each discrete component.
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
        <form onSubmit={handleDecode}>
          <label
            htmlFor="decoder-input"
            style={{
              display: "block",
              fontSize: "14px",
              fontWeight: 600,
              color: "var(--text-primary)",
              marginBottom: "8px",
            }}
          >
            Enter OpenPlate Filename to Decode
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
                id="decoder-input"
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
              className="decoder-submit-btn"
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
              <span>Decode</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>

        {/* Example Chips (2 Valid Examples) */}
        <div style={{ marginTop: "16px", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
            Valid examples:
          </span>
          {DECODER_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => handleChipClick(ex)}
              style={{
                padding: "5px 12px",
                borderRadius: "var(--radius-pill)",
                backgroundColor: "var(--surface-neutral)",
                border: "1px solid var(--border-default)",
                color: "var(--text-secondary)",
                fontSize: "12px",
                fontFamily: "var(--font-mono)",
                cursor: "pointer",
                transition: "all var(--transition-fast)",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#0284C7";
                e.currentTarget.style.color = "#0284C7";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "var(--border-default)";
                e.currentTarget.style.color = "var(--text-secondary)";
              }}
            >
              {ex}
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
                backgroundColor: "rgba(2, 132, 199, 0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#0284C7",
              }}
            >
              <FileSearch size={22} />
            </div>
            <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>
              Results appear here
            </h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", maxWidth: "420px" }}>
              Enter a standardized filename above or choose an example chip to see its components deconstructed.
            </p>
          </div>
        )}

        {/* Error State */}
        {hasAttempted && !decoded && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            style={{
              padding: "20px 24px",
              borderRadius: "var(--radius-card)",
              border: "1px solid var(--status-error-border)",
              backgroundColor: "var(--status-error-bg)",
              color: "var(--status-error-text)",
              display: "flex",
              alignItems: "flex-start",
              gap: "14px",
              outline: "none",
            }}
          >
            <XCircle size={20} style={{ flexShrink: 0, marginTop: "2px" }} />
            <div>
              <h3 style={{ fontSize: "15px", fontWeight: 700, marginBottom: "4px" }}>
                Non-conforming OpenPlate filename
              </h3>
              <p style={{ fontSize: "13.5px", lineHeight: 1.5 }}>
                The provided filename does not match the OpenPlate structure (
                <code style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                  &lt;category&gt;_&lt;title&gt;_&lt;LANG&gt;_&lt;YYYY_MM_DD&gt;.&lt;ext&gt;
                </code>
                ).
              </p>
              <p style={{ fontSize: "12.5px", marginTop: "6px", opacity: 0.9 }}>
                Check that it contains 3-letter language code, valid YYYY_MM_DD date, and dot extension.
              </p>
            </div>
          </div>
        )}

        {/* Success State */}
        {hasAttempted && decoded && (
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
            {/* Green Summary Banner */}
            <div
              style={{
                padding: "16px 20px",
                borderRadius: "var(--radius-card)",
                border: "1px solid var(--status-success-border)",
                backgroundColor: "var(--status-success-bg)",
                color: "var(--status-success-text)",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              <div>
                <span style={{ fontSize: "14.5px", fontWeight: 700 }}>
                  Successfully Decoded Standardized Filename
                </span>
                <span style={{ fontSize: "13px", marginLeft: "8px", opacity: 0.9 }}>
                  Conforms to Spec 3.0 taxonomy
                </span>
              </div>
            </div>

            {/* Component Table with Plain Meaning */}
            <div
              className="glass-panel"
              style={{
                padding: "20px 24px",
                backgroundColor: "var(--surface-neutral)",
                borderRadius: "var(--radius-panel)",
                border: "1px solid var(--border-default)",
                boxShadow: "var(--shadow-soft)",
              }}
            >
              <h4 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "14px" }}>
                Deconstructed Components
              </h4>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px" }}>
                  <thead>
                    <tr style={{ borderBottom: "1.5px solid var(--border-subtle)", textAlign: "left" }}>
                      <th style={{ padding: "10px 14px", color: "var(--text-muted)", fontWeight: 600 }}>Segment</th>
                      <th style={{ padding: "10px 14px", color: "var(--text-muted)", fontWeight: 600 }}>Decoded Value</th>
                      <th style={{ padding: "10px 14px", color: "var(--text-muted)", fontWeight: 600 }}>Plain Meaning</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "12px 14px", fontWeight: 600, color: "#0D9488" }}>Category</td>
                      <td style={{ padding: "12px 14px", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        {decoded.category}
                      </td>
                      <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>
                        Semantic file category ({decoded.category})
                      </td>
                    </tr>
                    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "12px 14px", fontWeight: 600, color: "#0284C7" }}>Title</td>
                      <td style={{ padding: "12px 14px", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        {decoded.title}
                      </td>
                      <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>
                        Primary content description in full words
                      </td>
                    </tr>
                    {decoded.creatorOrEvent && (
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "12px 14px", fontWeight: 600, color: "#0EA5E9" }}>Creator / Event</td>
                        <td style={{ padding: "12px 14px", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                          {decoded.creatorOrEvent}
                        </td>
                        <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>
                          Associated author, artist, or event context
                        </td>
                      </tr>
                    )}
                    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "12px 14px", fontWeight: 600, color: "#7C3AED" }}>Language</td>
                      <td style={{ padding: "12px 14px", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        {decoded.language}
                      </td>
                      <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>
                        Document language code ({decoded.language})
                      </td>
                    </tr>
                    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "12px 14px", fontWeight: 600, color: "#D97706" }}>Date</td>
                      <td style={{ padding: "12px 14px", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        {decoded.date?.raw}
                      </td>
                      <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>
                        Calendar timestamp: Year {decoded.date?.year}, Month {decoded.date?.month}, Day {decoded.date?.day}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "12px 14px", fontWeight: 600, color: "#475569" }}>Extension</td>
                      <td style={{ padding: "12px 14px", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        .{decoded.extension}
                      </td>
                      <td style={{ padding: "12px 14px", color: "var(--text-secondary)" }}>
                        File format extension ({decoded.extension})
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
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
          .decoder-submit-btn {
            width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
};

export default DecodingInterface;
