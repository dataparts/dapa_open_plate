import React, { useState, useEffect, useMemo } from "react";
import { StructuredPlateInput, CATEGORIES } from "../../../src/engine";
import { generateLocalPlate } from "../services/api";
import { Sparkles, RotateCcw, AlertCircle, ChevronDown, Eye } from "lucide-react";

interface StructuredInputFormProps {
  onSubmit: (input: StructuredPlateInput) => void;
  isLoading: boolean;
  initialValues?: StructuredPlateInput;
  onValuesChange?: (values: StructuredPlateInput) => void;
}

export const StructuredInputForm: React.FC<StructuredInputFormProps> = ({
  onSubmit,
  isLoading,
  initialValues,
  onValuesChange,
}) => {
  const [category, setCategory] = useState<string>(initialValues?.category || "document");
  const [language, setLanguage] = useState(initialValues?.language || "ENG");
  const [title, setTitle] = useState(initialValues?.title || "");
  const [creatorOrEvent, setCreatorOrEvent] = useState(initialValues?.creatorOrEvent || "");
  const [date, setDate] = useState<string>(() => {
    if (typeof initialValues?.date === "string") return initialValues.date;
    if (initialValues?.date instanceof Date) {
      return initialValues.date.toISOString().slice(0, 10).replace(/-/g, "_");
    }
    return "";
  });
  const [extension, setExtension] = useState(initialValues?.extension || "");

  // Validation errors per field
  const [titleError, setTitleError] = useState<string | null>(null);

  // Notify parent of state changes to preserve across mode toggles
  useEffect(() => {
    onValuesChange?.({
      category,
      language,
      title,
      creatorOrEvent,
      date,
      extension,
    });
  }, [category, language, title, creatorOrEvent, date, extension, onValuesChange]);

  // Handle Reset
  const handleReset = () => {
    setCategory("document");
    setLanguage("ENG");
    setTitle("");
    setCreatorOrEvent("");
    setDate("");
    setExtension("");
    setTitleError(null);
  };

  // Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError("Please enter a title or description using full words.");
      return;
    }

    setTitleError(null);

    const structured: StructuredPlateInput = {
      category: category.trim() || "document",
      title: trimmedTitle,
      description: trimmedTitle,
      creatorOrEvent: creatorOrEvent.trim() || undefined,
      language: language.trim().toUpperCase() || "ENG",
      date: date.trim() || undefined,
      extension: extension.trim() || undefined,
    };

    onSubmit(structured);
  };

  // Live Preview Engine (debounced ~150ms)
  const [debouncedInput, setDebouncedInput] = useState<StructuredPlateInput>({
    category,
    language,
    title,
    creatorOrEvent,
    date,
    extension,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedInput({
        category,
        language,
        title,
        creatorOrEvent,
        date,
        extension,
      });
    }, 150);
    return () => clearTimeout(timer);
  }, [category, language, title, creatorOrEvent, date, extension]);

  const livePreview = useMemo(() => {
    try {
      const activeTitle = debouncedInput.title?.trim() || "title";
      const result = generateLocalPlate({
        category: debouncedInput.category?.trim() || "document",
        title: activeTitle,
        description: activeTitle,
        creatorOrEvent: debouncedInput.creatorOrEvent?.trim() || undefined,
        language: debouncedInput.language?.trim().toUpperCase() || "ENG",
        date: typeof debouncedInput.date === "string" ? debouncedInput.date.trim() || undefined : debouncedInput.date,
        extension: debouncedInput.extension?.trim() || "nakf",
      });
      return {
        name: result.generatedName,
        isCustom: !!debouncedInput.title?.trim(),
      };
    } catch {
      return {
        name: "document_title_ENG_YYYY_MM_DD.nakf",
        isCustom: false,
      };
    }
  }, [debouncedInput]);

  return (
    <div className="structured-layout" style={{ width: "100%" }}>
      {/* 2-Column Responsive Layout: Form (~60%) + Sticky Preview (~40%) */}
      <div
        className="structured-grid-container"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
          gap: "24px",
          alignItems: "start",
        }}
      >
        {/* Form Card (60%) */}
        <div
          className="glass-panel"
          style={{
            padding: "24px",
            backgroundColor: "#FFFFFF",
            borderRadius: "var(--radius-panel)",
            border: "1px solid var(--border-default)",
            boxShadow: "var(--shadow-soft)",
          }}
        >
          <div style={{ marginBottom: "20px" }}>
            <h2 style={{ fontSize: "17px", fontWeight: 700, color: "var(--text-primary)" }}>
              Structured Component Naming
            </h2>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "2px" }}>
              Define discrete metadata tokens to construct an OpenPlate compliant name.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {/* 12-Column Grid */}
            <div
              className="fields-12-grid"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(12, 1fr)",
                rowGap: "20px",
                columnGap: "16px",
              }}
            >
              {/* Row 1: Category (6 cols) */}
              <div style={{ gridColumn: "span 6" }} className="field-col-6">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                  <label htmlFor="field-category" style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                    Category
                  </label>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--accent-teal)", textTransform: "uppercase" }}>
                    Required
                  </span>
                </div>
                <div style={{ position: "relative" }}>
                  <select
                    id="field-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{
                      width: "100%",
                      minHeight: "48px",
                      borderRadius: "12px",
                      backgroundColor: "#FFFFFF",
                      border: "1.5px solid var(--border-default)",
                      padding: "0 36px 0 14px",
                      fontSize: "14px",
                      fontFamily: "var(--font-sans)",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      appearance: "none",
                      WebkitAppearance: "none",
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
                    aria-describedby="help-category"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    color="var(--text-muted)"
                    style={{
                      position: "absolute",
                      right: "12px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      pointerEvents: "none",
                    }}
                  />
                </div>
                <p id="help-category" style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "5px" }}>
                  What kind of file is this? Pick the closest match.
                </p>
              </div>

              {/* Row 1: Language code (6 cols) */}
              <div style={{ gridColumn: "span 6" }} className="field-col-6">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                  <label htmlFor="field-lang" style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                    Language Code
                  </label>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--accent-teal)", textTransform: "uppercase" }}>
                    Required
                  </span>
                </div>
                <input
                  id="field-lang"
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value.toUpperCase())}
                  placeholder="ENG"
                  maxLength={4}
                  style={{
                    width: "100%",
                    minHeight: "48px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: "1.5px solid var(--border-default)",
                    padding: "0 14px",
                    fontSize: "14px",
                    fontFamily: "var(--font-mono)",
                    color: "var(--text-primary)",
                    outline: "none",
                    transition: "all var(--transition-fast)",
                    textTransform: "uppercase",
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = "var(--accent-teal)";
                    e.target.style.boxShadow = "0 0 0 3px rgba(13, 148, 136, 0.25)";
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = "var(--border-default)";
                    e.target.style.boxShadow = "none";
                  }}
                  aria-describedby="help-lang"
                />
                <p id="help-lang" style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "5px" }}>
                  3-letter code, e.g. ENG, TAM, KOR.
                </p>
              </div>

              {/* Row 2: Title / Description (12 cols) */}
              <div style={{ gridColumn: "span 12" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                  <label htmlFor="field-title" style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                    Title / Description
                  </label>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--accent-teal)", textTransform: "uppercase" }}>
                    Required
                  </span>
                </div>
                <input
                  id="field-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (titleError) setTitleError(null);
                  }}
                  placeholder="train ticket"
                  style={{
                    width: "100%",
                    minHeight: "48px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: `1.5px solid ${titleError ? "var(--status-error-border)" : "var(--border-default)"}`,
                    padding: "0 14px",
                    fontSize: "14px",
                    fontFamily: "var(--font-sans)",
                    color: "var(--text-primary)",
                    outline: "none",
                    transition: "all var(--transition-fast)",
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = "var(--accent-teal)";
                    e.target.style.boxShadow = "0 0 0 3px rgba(13, 148, 136, 0.25)";
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = titleError ? "var(--status-error-border)" : "var(--border-default)";
                    e.target.style.boxShadow = "none";
                  }}
                  aria-invalid={!!titleError}
                  aria-describedby={titleError ? "title-error" : "help-title"}
                  required
                />
                {titleError ? (
                  <div
                    id="title-error"
                    role="alert"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      color: "var(--status-error-text)",
                      fontSize: "12.5px",
                      marginTop: "5px",
                    }}
                  >
                    <AlertCircle size={14} />
                    <span>{titleError}</span>
                  </div>
                ) : (
                  <p id="help-title" style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "5px" }}>
                    Full descriptive words, e.g. train ticket.
                  </p>
                )}
              </div>

              {/* Row 3: Creator / Event (6 cols) */}
              <div style={{ gridColumn: "span 6" }} className="field-col-6">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                  <label htmlFor="field-creator" style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                    Creator / Event
                  </label>
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
                    Optional
                  </span>
                </div>
                <input
                  id="field-creator"
                  type="text"
                  value={creatorOrEvent}
                  onChange={(e) => setCreatorOrEvent(e.target.value)}
                  placeholder="soundarya sriram"
                  style={{
                    width: "100%",
                    minHeight: "48px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: "1.5px solid var(--border-default)",
                    padding: "0 14px",
                    fontSize: "14px",
                    fontFamily: "var(--font-sans)",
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
                  aria-describedby="help-creator"
                />
                <p id="help-creator" style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "5px" }}>
                  Optional. A person or event this file relates to.
                </p>
              </div>

              {/* Row 3: Date (6 cols) */}
              <div style={{ gridColumn: "span 6" }} className="field-col-6">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                  <label htmlFor="field-date" style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                    Date
                  </label>
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
                    Optional
                  </span>
                </div>
                <input
                  id="field-date"
                  type="text"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  placeholder="YYYY_MM_DD"
                  style={{
                    width: "100%",
                    minHeight: "48px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: "1.5px solid var(--border-default)",
                    padding: "0 14px",
                    fontSize: "14px",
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
                  aria-describedby="help-date"
                />
                <p id="help-date" style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "5px" }}>
                  Defaults to today. Format YYYY_MM_DD.
                </p>
              </div>

              {/* Row 4: Extension (6 cols) */}
              <div style={{ gridColumn: "span 6" }} className="field-col-6">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                  <label htmlFor="field-ext" style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)" }}>
                    Extension
                  </label>
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
                    Optional
                  </span>
                </div>
                <input
                  id="field-ext"
                  type="text"
                  value={extension}
                  onChange={(e) => setExtension(e.target.value.toLowerCase())}
                  placeholder="pdf"
                  style={{
                    width: "100%",
                    minHeight: "48px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: "1.5px solid var(--border-default)",
                    padding: "0 14px",
                    fontSize: "14px",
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
                  aria-describedby="help-ext"
                />
                <p id="help-ext" style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "5px" }}>
                  e.g. pdf, mp3, csv. Falls back to nakf if empty.
                </p>
              </div>
            </div>

            {/* Actions: Primary "Generate name" + Secondary "Reset" */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "12px",
                marginTop: "28px",
                paddingTop: "16px",
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              <button
                type="button"
                onClick={handleReset}
                style={{
                  padding: "10px 18px",
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--border-default)",
                  backgroundColor: "#FFFFFF",
                  color: "var(--text-secondary)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                  minHeight: "44px",
                  transition: "all var(--transition-fast)",
                }}
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>

              <button
                type="submit"
                disabled={isLoading}
                style={{
                  padding: "10px 24px",
                  borderRadius: "var(--radius-control)",
                  backgroundColor: "var(--accent-teal)",
                  color: "#FFFFFF",
                  fontSize: "14px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  boxShadow: "0 2px 10px rgba(13, 148, 136, 0.3)",
                  cursor: isLoading ? "not-allowed" : "pointer",
                  minHeight: "44px",
                  transition: "all var(--transition-fast)",
                }}
              >
                <Sparkles size={16} />
                <span>Generate name</span>
              </button>
            </div>
          </form>
        </div>

        {/* Sticky Live-Preview Card (40%) */}
        <div
          className="glass-panel preview-sticky-card"
          style={{
            padding: "24px",
            backgroundColor: "rgba(255, 255, 255, 0.8)",
            borderRadius: "var(--radius-panel)",
            border: "1px solid var(--border-glass)",
            boxShadow: "var(--shadow-soft)",
            position: "sticky",
            top: "80px",
          }}
          aria-live="polite"
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
            <Eye size={17} color="var(--accent-teal)" />
            <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>
              Live Deterministic Preview
            </h3>
          </div>

          <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", marginBottom: "16px", lineHeight: 1.5 }}>
            Output updates dynamically as fields are edited using the Spec 3.0 shared naming engine.
          </p>

          {/* Rendered Live Name Box */}
          <div
            style={{
              padding: "16px",
              backgroundColor: "rgba(15, 23, 42, 0.04)",
              borderRadius: "var(--radius-control)",
              border: "1px solid var(--border-subtle)",
              fontFamily: "var(--font-mono)",
              fontSize: "16px",
              fontWeight: 700,
              overflowWrap: "anywhere",
              wordBreak: "break-word",
              marginBottom: "20px",
              lineHeight: 1.45,
            }}
          >
            <span style={{ color: category ? "#0D9488" : "var(--text-muted)" }}>
              {category || "<category>"}
            </span>
            <span style={{ color: "var(--text-muted)" }}>_</span>
            <span style={{ color: title.trim() ? "#0284C7" : "var(--text-muted)" }}>
              {title.trim().replace(/\s+/g, "_") || "<title>"}
            </span>
            {creatorOrEvent.trim() && (
              <>
                <span style={{ color: "var(--text-muted)" }}>_</span>
                <span style={{ color: "#0EA5E9" }}>
                  {creatorOrEvent.trim().replace(/\s+/g, "_")}
                </span>
              </>
            )}
            <span style={{ color: "var(--text-muted)" }}>_</span>
            <span style={{ color: language ? "#7C3AED" : "var(--text-muted)" }}>
              {language.trim().toUpperCase() || "ENG"}
            </span>
            <span style={{ color: "var(--text-muted)" }}>_</span>
            <span style={{ color: date ? "#D97706" : "var(--text-muted)" }}>
              {date.trim() || livePreview.name.split("_").slice(-3).join(".").split(".")[0] || "YYYY_MM_DD"}
            </span>
            <span style={{ color: extension ? "#475569" : "var(--text-muted)" }}>
              .{extension.trim() || "nakf"}
            </span>
          </div>

          {/* Tokens Breakdown Checklist */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12.5px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Category:</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#0D9488", fontWeight: 600 }}>
                {category || "document"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Title:</span>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  color: title.trim() ? "#0284C7" : "var(--text-muted)",
                  fontWeight: 600,
                  maxWidth: "180px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {title.trim() || "required"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Language:</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#7C3AED", fontWeight: 600 }}>
                {language || "ENG"}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Extension:</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#475569", fontWeight: 600 }}>
                .{extension.trim() || "nakf"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Stacking below 1024px and 640px */}
      <style>{`
        @media (max-width: 1023px) {
          .structured-grid-container {
            grid-template-columns: 1fr !important;
          }
          .preview-sticky-card {
            position: static !important;
            margin-top: 16px;
          }
        }
        @media (max-width: 639px) {
          .field-col-6 {
            grid-column: span 12 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default StructuredInputForm;
