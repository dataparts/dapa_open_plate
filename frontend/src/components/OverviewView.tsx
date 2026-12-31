import React, { useState } from "react";
import {
  Sparkles,
  Binary,
  ShieldCheck,
  Clock,
  ArrowRight,
  BookOpen,
  Chrome,
  FolderSync,
  Search,
  Cpu,
  Layers
} from "lucide-react";
import { NavItem } from "./Sidebar";

interface OverviewViewProps {
  onNavigate: (destination: NavItem) => void;
  onOpenDocs: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate, onOpenDocs }) => {
  const [activeSegment, setActiveSegment] = useState<string | null>("category");

  const segments = [
    {
      id: "category",
      label: "category",
      example: "ticket",
      color: "#0D9488", // teal
      bg: "rgba(13, 148, 136, 0.12)",
      border: "rgba(13, 148, 136, 0.3)",
      title: "Document Category",
      description:
        "Document class or semantic category (e.g., ticket, invoice, report, audio, image). Provides instant grouping and top-level sorting in file managers.",
    },
    {
      id: "title",
      label: "title",
      example: "train",
      color: "#0284C7", // sky blue
      bg: "rgba(2, 132, 199, 0.12)",
      border: "rgba(2, 132, 199, 0.3)",
      title: "Descriptive Title",
      description:
        "Clear, full-word descriptor in lowercase with single underscore separators. Preserves complete meaningful terms without consonant abbreviation.",
    },
    {
      id: "lang",
      label: "LANG",
      example: "ENG",
      color: "#7C3AED", // purple
      bg: "rgba(124, 58, 237, 0.12)",
      border: "rgba(124, 58, 237, 0.3)",
      title: "Language Code",
      description:
        "Standard 3-letter uppercase language code (e.g. ENG, TAM, KOR, DEU, FRA). Positioned deterministically before the date stamp.",
    },
    {
      id: "date",
      label: "YYYY_MM_DD",
      example: "2026_11_24",
      color: "#D97706", // amber
      bg: "rgba(217, 119, 6, 0.12)",
      border: "rgba(217, 119, 6, 0.3)",
      title: "ISO Calendar Date",
      description:
        "Four-digit year, two-digit month, and two-digit day separated by underscores. Guarantees true chronological file sorting regardless of OS locale.",
    },
    {
      id: "ext",
      label: "ext",
      example: "pdf",
      color: "#475569", // slate
      bg: "rgba(71, 85, 105, 0.12)",
      border: "rgba(71, 85, 105, 0.3)",
      title: "Original Extension",
      description:
        "Preserves original file format in lowercase (e.g., .pdf, .png, .mp3, .csv) with standard dot prefix.",
    },
  ];

  const activeSegmentData = segments.find((s) => s.id === activeSegment) || segments[0];

  const benefits = [
    {
      icon: <FolderSync size={20} color="var(--accent-teal)" />,
      title: "Sortable by Design",
      description:
        "Category grouping combined with ISO YYYY_MM_DD dates naturally aligns files chronologically in any file browser or terminal.",
    },
    {
      icon: <Search size={20} color="var(--accent-cyan)" />,
      title: "Instant Searchability",
      description:
        "Full descriptive words and standardized tokens make locating files via Spotlight, Windows Search, or grep effortless.",
    },
    {
      icon: <Layers size={20} color="#7C3AED" />,
      title: "Predictable Team Sharing",
      description:
        "Eliminates 'final_v2_revised_draft.pdf' chaos by enforcing uniform, deterministic naming across your entire organization.",
    },
    {
      icon: <Cpu size={20} color="#D97706" />,
      title: "Automation & Pipeline Ready",
      description:
        "Rigid token structure allows scripts, data pipelines, and backup routines to reliably parse metadata directly from the filename.",
    },
  ];

  const steps = [
    {
      num: "01",
      title: "Input or Upload",
      desc: "Paste messy filenames, enter structured fields, or drop batches of local files.",
    },
    {
      num: "02",
      title: "Deterministic Engine",
      desc: "OpenPlate extracts category, full-word title, language code, and validated dates.",
    },
    {
      num: "03",
      title: "Copy or Download",
      desc: "Instant one-click clipboard copying or download renamed files ready for production.",
    },
  ];

  const tools = [
    {
      id: "generate" as NavItem,
      title: "Filename Standardizer",
      desc: "Standardize free-text or structured inputs using the Spec 3.0 deterministic engine.",
      icon: <Sparkles size={22} color="var(--accent-teal)" />,
      badge: "Core Tool",
    },
    {
      id: "decode" as NavItem,
      title: "Filename Decoder",
      desc: "Deconstruct and inspect individual component segments of any standardized filename.",
      icon: <Binary size={22} color="var(--accent-cyan)" />,
      badge: "Inspection",
    },
    {
      id: "validate" as NavItem,
      title: "Format Validator",
      desc: "Validate calendar leap years, segment boundaries, and verify Spec 3.0 compliance.",
      icon: <ShieldCheck size={22} color="var(--accent-teal)" />,
      badge: "Validation",
    },
    {
      id: "history" as NavItem,
      title: "Standardization History",
      desc: "Search, copy, review transformations, and export past standardized filename records.",
      icon: <Clock size={22} color="#7C3AED" />,
      badge: "Auditing",
    },
  ];

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* Ambient Visual Orbs (Overview only, disabled in prefers-reduced-motion) */}
      <div
        className="ambient-orb"
        style={{
          position: "absolute",
          top: "-40px",
          right: "8%",
          width: "360px",
          height: "360px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(20, 184, 166, 0.12) 0%, rgba(20, 184, 166, 0) 70%)",
          filter: "blur(40px)",
          pointerEvents: "none",
          zIndex: 0,
        }}
        aria-hidden="true"
      />
      <div
        className="ambient-orb"
        style={{
          position: "absolute",
          top: "320px",
          left: "-60px",
          width: "420px",
          height: "420px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(14, 165, 233, 0.10) 0%, rgba(14, 165, 233, 0) 70%)",
          filter: "blur(50px)",
          pointerEvents: "none",
          zIndex: 0,
        }}
        aria-hidden="true"
      />

      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: "40px" }}>
        {/* ================================================================
            HERO SECTION
           ================================================================ */}
        <section
          style={{
            textAlign: "center",
            padding: "clamp(24px, 4vw, 48px) clamp(16px, 3vw, 32px)",
            maxWidth: "880px",
            margin: "0 auto",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "5px 14px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: "rgba(20, 184, 166, 0.1)",
              border: "1px solid rgba(20, 184, 166, 0.25)",
              color: "var(--accent-teal)",
              fontSize: "12.5px",
              fontWeight: 600,
              marginBottom: "20px",
            }}
          >
            <Sparkles size={14} />
            <span>OpenPlate Spec 3.0 — Precision File Taxonomy</span>
          </div>

          <h1
            style={{
              fontSize: "clamp(30px, 4.2vw, 46px)",
              fontWeight: 800,
              lineHeight: 1.18,
              color: "var(--brand-navy)",
              letterSpacing: "-0.03em",
              marginBottom: "16px",
            }}
          >
            Name every file the same way, <span className="gradient-phrase">every time.</span>
          </h1>

          <p
            style={{
              fontSize: "clamp(15px, 1.8vw, 17px)",
              color: "var(--text-secondary)",
              lineHeight: 1.6,
              maxWidth: "680px",
              margin: "0 auto 28px auto",
            }}
          >
            OpenPlate standardizes filenames across teams, operating systems, and automation pipelines with zero
            ambiguity. Fully deterministic, offline-capable, and sortable by design.
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "14px",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <button
              onClick={() => onNavigate("generate")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "12px 24px",
                borderRadius: "var(--radius-pill)",
                backgroundColor: "var(--accent-teal)",
                color: "#FFFFFF",
                fontSize: "14.5px",
                fontWeight: 600,
                boxShadow: "0 4px 14px rgba(13, 148, 136, 0.35)",
                transition: "all var(--transition-fast)",
                minHeight: "44px",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--accent-teal-bright)")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "var(--accent-teal)")}
            >
              <span>Start naming files</span>
              <ArrowRight size={16} />
            </button>

            <button
              onClick={onOpenDocs}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "12px 22px",
                borderRadius: "var(--radius-pill)",
                backgroundColor: "rgba(255, 255, 255, 0.8)",
                border: "1px solid var(--border-default)",
                color: "var(--text-primary)",
                fontSize: "14.5px",
                fontWeight: 600,
                boxShadow: "var(--shadow-soft)",
                minHeight: "44px",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#FFFFFF")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.8)")}
            >
              <BookOpen size={16} color="var(--text-secondary)" />
              <span>Read the documentation</span>
            </button>
          </div>
        </section>

        {/* ================================================================
            INTERACTIVE FORMAT ANATOMY
           ================================================================ */}
        <section
          className="glass-panel"
          style={{
            padding: "clamp(20px, 3vw, 32px)",
            maxWidth: "960px",
            margin: "0 auto",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "18px",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)" }}>
                OpenPlate Spec 3.0 Anatomy
              </h2>
              <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "2px" }}>
                Hover, tap, or focus any token to inspect its role and formatting rules.
              </p>
            </div>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 600,
                color: "var(--text-muted)",
                backgroundColor: "var(--bg-surface-subtle)",
                padding: "3px 10px",
                borderRadius: "var(--radius-pill)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              Deterministic Standard
            </span>
          </div>

          {/* Interactive Token Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
              padding: "16px 20px",
              backgroundColor: "rgba(15, 23, 42, 0.04)",
              borderRadius: "var(--radius-card)",
              border: "1px solid var(--border-subtle)",
              marginBottom: "20px",
              fontFamily: "var(--font-mono)",
              fontSize: "clamp(14px, 2.2vw, 17px)",
              fontWeight: 600,
            }}
          >
            {segments.map((seg, idx) => {
              const isSelected = activeSegment === seg.id;
              return (
                <React.Fragment key={seg.id}>
                  <button
                    onClick={() => setActiveSegment(seg.id)}
                    onMouseEnter={() => setActiveSegment(seg.id)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "var(--radius-control)",
                      backgroundColor: isSelected ? seg.bg : "rgba(255, 255, 255, 0.8)",
                      border: `1.5px solid ${isSelected ? seg.color : "var(--border-subtle)"}`,
                      color: isSelected ? seg.color : "var(--text-secondary)",
                      boxShadow: isSelected ? `0 2px 8px ${seg.bg}` : "none",
                      transition: "all var(--transition-fast)",
                      cursor: "pointer",
                      display: "inline-flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "2px",
                    }}
                    aria-label={`Inspect ${seg.label} token`}
                  >
                    <span style={{ fontSize: "11px", fontWeight: 700, opacity: 0.85, textTransform: "uppercase" }}>
                      {seg.label}
                    </span>
                    <span style={{ fontSize: "14px", color: seg.color }}>{seg.example}</span>
                  </button>
                  {idx < segments.length - 1 && (
                    <span style={{ color: "var(--text-muted)", fontWeight: 700 }}>
                      {idx === segments.length - 2 ? "." : "_"}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Segment Details Box */}
          <div
            style={{
              padding: "18px 22px",
              backgroundColor: activeSegmentData.bg,
              border: `1px solid ${activeSegmentData.border}`,
              borderRadius: "var(--radius-card)",
              display: "flex",
              alignItems: "flex-start",
              gap: "14px",
              transition: "all var(--transition-fast)",
            }}
          >
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                backgroundColor: activeSegmentData.color,
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "14px",
                flexShrink: 0,
              }}
            >
              {activeSegmentData.label[0].toUpperCase()}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>
                  {activeSegmentData.title}
                </h3>
                <code
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: activeSegmentData.color,
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  &lt;{activeSegmentData.label}&gt;
                </code>
              </div>
              <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", marginTop: "4px", lineHeight: 1.5 }}>
                {activeSegmentData.description}
              </p>
              <div style={{ marginTop: "8px", fontSize: "12px", color: "var(--text-muted)" }}>
                Example token:{" "}
                <strong style={{ color: activeSegmentData.color, fontFamily: "var(--font-mono)" }}>
                  {activeSegmentData.example}
                </strong>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: "16px",
              fontSize: "12.5px",
              color: "var(--text-muted)",
              textAlign: "right",
              fontFamily: "var(--font-mono)",
            }}
          >
            Example result: <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>ticket_train_ENG_2026_11_24.pdf</span>
          </div>
        </section>

        {/* ================================================================
            WHAT IS OPENPLATE & BENEFITS
           ================================================================ */}
        <section style={{ maxWidth: "960px", margin: "0 auto", width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: "28px" }}>
            <h2 style={{ fontSize: "22px", fontWeight: 700, color: "var(--text-primary)" }}>
              Why Filename Standardization Matters
            </h2>
            <p style={{ fontSize: "14.5px", color: "var(--text-secondary)", maxWidth: "620px", margin: "6px auto 0 auto" }}>
              Messy downloads, unstructured imports, and arbitrary naming break indexing and clutter shared storage.
              OpenPlate turns arbitrary filenames into predictable, structured assets.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "18px",
            }}
          >
            {benefits.map((b, i) => (
              <div
                key={i}
                className="glass-panel"
                style={{
                  padding: "22px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "var(--radius-control)",
                    backgroundColor: "rgba(255, 255, 255, 0.9)",
                    border: "1px solid var(--border-subtle)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "var(--shadow-soft)",
                  }}
                >
                  {b.icon}
                </div>
                <h3 style={{ fontSize: "15px", fontWeight: 700, color: "var(--text-primary)" }}>{b.title}</h3>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.55 }}>{b.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================
            3-STEP HOW IT WORKS
           ================================================================ */}
        <section
          className="glass-panel"
          style={{
            padding: "clamp(24px, 3.5vw, 36px)",
            maxWidth: "960px",
            margin: "0 auto",
            width: "100%",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: "32px" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "var(--accent-teal)",
              }}
            >
              Simple Workflow
            </span>
            <h2 style={{ fontSize: "22px", fontWeight: 700, color: "var(--text-primary)", marginTop: "4px" }}>
              Standardize in Three Steps
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "24px",
            }}
          >
            {steps.map((st) => (
              <div
                key={st.num}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: "8px",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    fontSize: "28px",
                    fontWeight: 800,
                    color: "rgba(13, 148, 136, 0.3)",
                    fontFamily: "var(--font-mono)",
                    lineHeight: 1,
                  }}
                >
                  {st.num}
                </span>
                <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>{st.title}</h3>
                <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>{st.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================
            OPENPLATE TOOLS SUITE
           ================================================================ */}
        <section style={{ maxWidth: "960px", margin: "0 auto", width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <h2 style={{ fontSize: "22px", fontWeight: 700, color: "var(--text-primary)" }}>Integrated Workspace Tools</h2>
            <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginTop: "4px" }}>
              Dedicated utilities to generate, inspect, validate, and track standardized filenames.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "18px",
            }}
          >
            {tools.map((tool) => (
              <div
                key={tool.id}
                className="glass-panel"
                style={{
                  padding: "22px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "14px",
                  transition: "transform var(--transition-fast), box-shadow var(--transition-fast)",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                    <div
                      style={{
                        width: "42px",
                        height: "42px",
                        borderRadius: "var(--radius-control)",
                        backgroundColor: "rgba(255, 255, 255, 0.9)",
                        border: "1px solid var(--border-subtle)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "var(--shadow-soft)",
                      }}
                    >
                      {tool.icon}
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "var(--radius-pill)",
                        backgroundColor: "var(--bg-surface-subtle)",
                        color: "var(--text-muted)",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      {tool.badge}
                    </span>
                  </div>

                  <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)" }}>{tool.title}</h3>
                  <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "6px", lineHeight: 1.5 }}>
                    {tool.desc}
                  </p>
                </div>

                <button
                  onClick={() => onNavigate(tool.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "var(--accent-teal)",
                    fontSize: "13px",
                    fontWeight: 600,
                    padding: "6px 0",
                  }}
                >
                  <span>Open tool</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================
            BROWSER EXTENSION CARD (Accurate Local Build Info)
           ================================================================ */}
        <section
          className="glass-panel"
          style={{
            padding: "28px",
            maxWidth: "960px",
            margin: "0 auto 20px auto",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "20px",
            borderLeft: "4px solid var(--accent-teal)",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "16px", maxWidth: "620px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "var(--radius-card)",
                backgroundColor: "rgba(20, 184, 166, 0.12)",
                border: "1px solid rgba(20, 184, 166, 0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--accent-teal)",
                flexShrink: 0,
              }}
            >
              <Chrome size={24} />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h3 style={{ fontSize: "17px", fontWeight: 700, color: "var(--text-primary)" }}>
                  OpenPlate Browser Extension (Manifest V3)
                </h3>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    backgroundColor: "rgba(13, 148, 136, 0.12)",
                    color: "var(--accent-teal)",
                    padding: "2px 8px",
                    borderRadius: "var(--radius-pill)",
                  }}
                >
                  Chrome &amp; Edge
                </span>
              </div>
              <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", marginTop: "6px", lineHeight: 1.5 }}>
                Standardize downloads automatically as you browse. Build the extension package locally using{" "}
                <code style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>
                  npm run extension:build
                </code>{" "}
                and load unpacked from <code style={{ fontSize: "12px", fontFamily: "var(--font-mono)" }}>extension/dist/</code>.
              </p>
            </div>
          </div>

          <button
            onClick={() => onNavigate("generate")}
            style={{
              padding: "10px 18px",
              backgroundColor: "rgba(255, 255, 255, 0.9)",
              border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-control)",
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--text-primary)",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "var(--shadow-soft)",
              minHeight: "44px",
            }}
          >
            <Sparkles size={15} color="var(--accent-teal)" />
            <span>Try in Generator</span>
          </button>
        </section>
      </div>
    </div>
  );
};

export default OverviewView;
