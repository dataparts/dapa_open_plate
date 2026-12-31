import React from "react";
import { Menu, BookOpen, Clock, Sparkles, Binary, ShieldCheck, Settings, LayoutDashboard } from "lucide-react";
import { NavItem } from "./Sidebar";

interface HeaderProps {
  onToggleSidebar: () => void;
  onOpenDocs: () => void;
  activeNav: NavItem;
  // Recent panel toggle
  isRecentPanelOpen: boolean;
  onToggleRecentPanel: () => void;
  recentCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  onOpenDocs,
  activeNav,
  isRecentPanelOpen,
  onToggleRecentPanel,
  recentCount,
}) => {
  const getToolMeta = () => {
    switch (activeNav) {
      case "overview":
        return {
          title: "Overview",
          subtitle: "Explore OpenPlate and the Spec 3.0 file naming standard",
          icon: <LayoutDashboard size={17} color="var(--accent-teal)" />,
        };
      case "generate":
        return {
          title: "Rename Files",
          subtitle: "Generate consistent, standardized filenames using OpenPlate Spec 3.0",
          icon: <Sparkles size={17} color="var(--accent-teal)" />,
        };
      case "decode":
        return {
          title: "Filename Decoder",
          subtitle: "Deconstruct and inspect components of any standardized OpenPlate filename",
          icon: <Binary size={17} color="var(--accent-cyan)" />,
        };
      case "validate":
        return {
          title: "Format Validator",
          subtitle: "Verify calendar dates, naming segments, and compliance with Spec 3.0",
          icon: <ShieldCheck size={17} color="var(--accent-teal)" />,
        };
      case "history":
        return {
          title: "Standardization History",
          subtitle: "View, search, copy, sync, or export your standardized filename records",
          icon: <Clock size={17} color="var(--accent-teal)" />,
        };
      case "settings":
        return {
          title: "Settings",
          subtitle: "Workspace preferences, local privacy, and browser extension info",
          icon: <Settings size={17} color="var(--accent-teal)" />,
        };
    }
  };

  const meta = getToolMeta();

  // Show recent panel toggle only on Generation, Decoder, Validator
  const showRecentToggle = activeNav === "generate" || activeNav === "decode" || activeNav === "validate";

  return (
    <header
      style={{
        height: "60px",
        borderBottom: "1px solid var(--border-glass)",
        backgroundColor: "rgba(245, 248, 249, 0.85)",
        backdropFilter: "var(--glass-blur)",
        WebkitBackdropFilter: "var(--glass-blur)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 clamp(16px, 3vw, 32px)",
        position: "sticky",
        top: 0,
        zIndex: 40,
        flexShrink: 0,
      }}
    >
      {/* Left: Hamburger (mobile) & Tool Title */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
        {/* Mobile menu button */}
        <button
          onClick={onToggleSidebar}
          style={{
            padding: "8px",
            color: "var(--text-secondary)",
            borderRadius: "var(--radius-sm)",
            backgroundColor: "rgba(255, 255, 255, 0.8)",
            border: "1px solid var(--border-subtle)",
            display: "none",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "44px",
            minWidth: "44px",
          }}
          className="header-mobile-toggle"
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        {/* Page Title & Context Icon */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "30px",
              height: "30px",
              borderRadius: "8px",
              backgroundColor: "rgba(255, 255, 255, 0.9)",
              border: "1px solid var(--border-glass)",
              boxShadow: "0 1px 3px rgba(15, 42, 61, 0.04)",
              flexShrink: 0,
            }}
          >
            {meta.icon}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                fontSize: "15px",
                fontWeight: 700,
                color: "var(--text-primary)",
                letterSpacing: "-0.015em",
                margin: 0,
                lineHeight: 1.2,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {meta.title}
            </h1>
            <div
              className="header-subtitle"
              style={{
                fontSize: "11.5px",
                color: "var(--text-secondary)",
                lineHeight: 1.2,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                display: "none",
              }}
            >
              {meta.subtitle}
            </div>
          </div>
        </div>
      </div>

      {/* Right: The ONLY Documentation Link + Recent Panel Toggle (NO account controls) */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
        {/* The ONLY Documentation Link */}
        <button
          onClick={onOpenDocs}
          className="documentation-button"
          style={{
            color: "var(--text-primary)",
            backgroundColor: "rgba(255, 255, 255, 0.9)",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            fontSize: "13px",
            fontWeight: 600,
            padding: "8px 14px",
            borderRadius: "var(--radius-control)",
            border: "1px solid var(--border-glass)",
            boxShadow: "0 1px 3px rgba(15, 42, 61, 0.04)",
            transition: "background-color var(--transition-normal), color var(--transition-normal), border-color var(--transition-normal), box-shadow var(--transition-normal), transform var(--transition-fast)",
            minHeight: "44px",
          }}
          aria-label="Open documentation modal"
        >
          <BookOpen className="documentation-icon" size={16} color="var(--accent-teal)" />
          <span>Documentation</span>
        </button>

        {/* Recent Panel Toggle (on Generation, Decoder, Validator) */}
        {showRecentToggle && (
          <button
            onClick={onToggleRecentPanel}
            style={{
              color: isRecentPanelOpen ? "var(--accent-teal)" : "var(--text-secondary)",
              backgroundColor: isRecentPanelOpen ? "rgba(20, 184, 166, 0.12)" : "rgba(255, 255, 255, 0.9)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              fontWeight: 600,
              padding: "8px 12px",
              borderRadius: "var(--radius-control)",
              border: isRecentPanelOpen ? "1px solid rgba(20, 184, 166, 0.3)" : "1px solid var(--border-glass)",
              boxShadow: "0 1px 3px rgba(15, 42, 61, 0.04)",
              transition: "all var(--transition-fast)",
              minHeight: "44px",
            }}
            title={isRecentPanelOpen ? "Hide recent files panel" : "Show recent files panel"}
            aria-label={isRecentPanelOpen ? "Hide recent files panel" : "Show recent files panel"}
            aria-expanded={isRecentPanelOpen}
          >
            <Clock size={16} />
            <span className="header-recent-label">Recent</span>
            {recentCount > 0 && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "1px 6px",
                  borderRadius: "10px",
                  backgroundColor: isRecentPanelOpen ? "var(--accent-teal)" : "var(--bg-surface-subtle)",
                  color: isRecentPanelOpen ? "#FFFFFF" : "var(--text-secondary)",
                }}
              >
                {recentCount}
              </span>
            )}
          </button>
        )}
      </div>

      <style>{`
        @media (min-width: 900px) {
          .header-subtitle {
            display: block !important;
          }
        }
        @media (max-width: 768px) {
          .header-mobile-toggle {
            display: inline-flex !important;
          }
          .header-recent-label {
            display: none !important;
          }
        }
        .documentation-button:hover,
        .documentation-button:focus-visible {
          background-color: #111827;
          color: #FFFFFF;
          border-color: #111827;
          box-shadow: 0 6px 16px rgba(15, 42, 61, 0.16);
          transform: translateY(-1px);
        }
        .documentation-button .documentation-icon {
          color: var(--accent-teal);
          transition: color var(--transition-normal);
        }
        .documentation-button:hover .documentation-icon,
        .documentation-button:focus-visible .documentation-icon {
          color: #FFFFFF;
        }
        @media (prefers-reduced-motion: reduce) {
          .documentation-button,
          .documentation-button .documentation-icon {
            transition: none !important;
            transform: none !important;
          }
        }
      `}</style>
    </header>
  );
};

export default Header;
