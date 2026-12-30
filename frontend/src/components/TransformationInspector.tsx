import React, { useState } from "react";
import { TransformationTrace } from "../../../src/engine";
import { ChevronDown, ChevronUp, ListTree } from "lucide-react";

interface TransformationInspectorProps {
  trace: TransformationTrace;
}

export const TransformationInspector: React.FC<TransformationInspectorProps> = ({ trace }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  if (!trace || !trace.steps || trace.steps.length === 0) {
    return null;
  }

  return (
    <div
      style={{
        marginTop: "14px",
        borderRadius: "var(--radius-control)",
        border: "1px solid var(--border-default)",
        backgroundColor: "var(--bg-surface-subtle)",
        overflow: "hidden",
        fontSize: "13px",
      }}
    >
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
          backgroundColor: "var(--bg-card-solid)",
          borderBottom: isExpanded ? "1px solid var(--border-subtle)" : "none",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--accent-cyan)", fontWeight: 600 }}>
          <ListTree className="w-4 h-4" />
          <span>Transformation Inspector (Engine Trace)</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontSize: "11.5px" }}>
          <span>{trace.steps.length} segments</span>
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isExpanded && (
        <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
            Deterministic transformation applied by the pure OpenPlate engine:
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {trace.steps.map((step, idx) => (
              <div
                key={idx}
                style={{
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--bg-card-solid)",
                  border: "1px solid var(--border-subtle)",
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "12px",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: "4px",
                      backgroundColor: "var(--surface-blue)",
                      border: "1px solid var(--border-default)",
                      color: "var(--accent-cyan)",
                    }}
                  >
                    {step.outputSegment}
                  </span>
                  {step.sourceToken && (
                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                      from <code style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>{step.sourceToken}</code>
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                  <span
                    style={{
                      fontSize: "10.5px",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      fontWeight: 600,
                      color: "var(--text-muted)",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      backgroundColor: "var(--bg-surface-subtle)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {step.appliedRule.replace(/_/g, " ")}
                  </span>
                  <span style={{ color: "var(--text-primary)", fontSize: "12px" }}>
                    {step.explanation}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
