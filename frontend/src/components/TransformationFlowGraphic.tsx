import React, { useState } from "react";
import { Sparkles, CheckCircle2, Tag, Calendar, ChevronDown, ChevronUp } from "lucide-react";

export interface TransformationFlowGraphicProps {
  inputName?: string;
  resultName?: string;
  category?: string;
  title?: string;
  language?: string;
  date?: string;
  isExample?: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
}

export const TransformationFlowGraphic: React.FC<TransformationFlowGraphicProps> = ({
  inputName = "train ticket.pdf",
  resultName = "ticket_train_ENG_2026_11_24.pdf",
  category = "ticket",
  title = "train",
  language = "ENG",
  date = "2026_11_24",
  isExample = false,
  collapsible = false,
  defaultOpen = true,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: "rgba(255, 255, 255, 0.72)",
        backdropFilter: "var(--glass-blur)",
        WebkitBackdropFilter: "var(--glass-blur)",
        border: "1px solid var(--border-glass)",
        borderRadius: "var(--radius-card)",
        boxShadow: "var(--shadow-soft)",
        overflow: "hidden",
        transition: "all var(--transition-fast)",
      }}
    >
      {/* Header bar / Collapsible toggle */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 16px",
          borderBottom: isOpen ? "1px solid var(--border-glass)" : "none",
          backgroundColor: "rgba(255, 255, 255, 0.4)",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Sparkles size={14} color="var(--accent-teal)" />
          <span style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-primary)" }}>
            {collapsible ? "How this was built" : "OpenPlate Pipeline"}
          </span>
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              padding: "2px 8px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: isExample ? "var(--bg-surface-subtle)" : "rgba(20, 184, 166, 0.12)",
              color: isExample ? "var(--text-muted)" : "var(--accent-teal)",
              border: `1px solid ${isExample ? "var(--border-subtle)" : "rgba(20, 184, 166, 0.25)"}`,
            }}
          >
            {isExample ? "Example" : "Spec 3.0 Deterministic"}
          </span>
        </div>

        {collapsible && (
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "4px 8px",
              borderRadius: "var(--radius-sm)",
              fontSize: "12px",
              fontWeight: 600,
              color: "var(--text-secondary)",
              cursor: "pointer",
            }}
            aria-expanded={isOpen}
            aria-label={isOpen ? "Collapse pipeline breakdown" : "Expand pipeline breakdown"}
          >
            <span>{isOpen ? "Hide details" : "Show details"}</span>
            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
      </div>

      {/* Compact pipeline single row on desktop, 2x2 on mobile */}
      {isOpen && (
        <div
          className="pipeline-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "8px",
            padding: "12px 14px",
            alignItems: "center",
          }}
        >
          {/* Step 1: Input */}
          <div
            style={{
              padding: "8px 10px",
              backgroundColor: "rgba(241, 245, 249, 0.8)",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              minHeight: "56px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
              1. Raw Input
            </div>
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11.5px",
                color: "var(--text-secondary)",
                marginTop: "2px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={inputName}
            >
              {inputName}
            </div>
          </div>

          {/* Step 2: Category & Title */}
          <div
            style={{
              padding: "8px 10px",
              backgroundColor: "rgba(2, 132, 199, 0.08)",
              borderRadius: "var(--radius-sm)",
              border: "1px solid rgba(2, 132, 199, 0.2)",
              minHeight: "56px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "#0284C7",
                textTransform: "uppercase",
                display: "flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              <Tag size={10} />
              <span>2. Category &amp; Title</span>
            </div>
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11.5px",
                color: "#0284C7",
                fontWeight: 600,
                marginTop: "2px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={`${category}_${title}`}
            >
              {category} _ {title}
            </div>
          </div>

          {/* Step 3: Lang & Date */}
          <div
            style={{
              padding: "8px 10px",
              backgroundColor: "rgba(13, 148, 136, 0.08)",
              borderRadius: "var(--radius-sm)",
              border: "1px solid rgba(13, 148, 136, 0.2)",
              minHeight: "56px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "var(--accent-teal)",
                textTransform: "uppercase",
                display: "flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              <Calendar size={10} />
              <span>3. Lang &amp; Date</span>
            </div>
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11.5px",
                color: "var(--accent-teal)",
                fontWeight: 600,
                marginTop: "2px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={`${language}_${date}`}
            >
              {language} _ {date}
            </div>
          </div>

          {/* Step 4: Standardized Output */}
          <div
            style={{
              padding: "8px 10px",
              backgroundColor: "rgba(255, 255, 255, 0.95)",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--accent-teal-bright)",
              boxShadow: "0 0 0 1px rgba(20, 184, 166, 0.2)",
              minHeight: "56px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "var(--text-primary)",
                textTransform: "uppercase",
                display: "flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              <CheckCircle2 size={10} color="var(--accent-teal)" />
              <span>Standardized Result</span>
            </div>
            <div
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11.5px",
                color: "var(--text-primary)",
                fontWeight: 700,
                marginTop: "2px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={resultName}
            >
              {resultName}
            </div>
          </div>
        </div>
      )}

      {/* Responsive 2x2 grid below 640px */}
      <style>{`
        @media (max-width: 640px) {
          .pipeline-grid {
            grid-template-columns: 1fr 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};

export default TransformationFlowGraphic;
