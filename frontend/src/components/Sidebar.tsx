import React, { useEffect } from "react";
import {
  Sparkles,
  Binary,
  ShieldCheck,
  Clock,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogIn,
  Cloud,
  ChevronRight,
  Wrench,
  Shield,
  Settings,
  LayoutDashboard,
} from "lucide-react";
import { UserProfile } from "../types/plate";
import { BrandLogo } from "./BrandLogo";

export type NavItem = "overview" | "generate" | "decode" | "validate" | "history" | "settings";

interface SidebarNavItem {
  id: NavItem;
  label: string;
  description: string;
  icon: React.ReactNode;
  badge?: number;
}

interface SidebarProps {
  // Mobile drawer
  isOpen: boolean;
  onClose: () => void;
  // Navigation
  activeNav: NavItem;
  onSelectNav: (item: NavItem) => void;
  // History count
  recentCount: number;
  // Account
  user: UserProfile | null;
  onOpenAuth: () => void;
  onOpenAccount: () => void;
  // Desktop collapse state
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  // Sync status label from shared store
  syncStatusLabel?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  activeNav,
  onSelectNav,
  recentCount,
  user,
  onOpenAuth,
  onOpenAccount,
  isCollapsed,
  onToggleCollapse,
  syncStatusLabel = "Local only",
}) => {
  const isAdvancedRoute = activeNav === "decode" || activeNav === "validate";
  const [advancedManuallyOpen, setAdvancedManuallyOpen] = React.useState(false);
  const isAdvancedOpen = isAdvancedRoute || advancedManuallyOpen;

  // Accessibility: Close mobile drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const overviewItem: SidebarNavItem = {
      id: "overview",
      label: "Overview",
      description: "Explore OpenPlate and Spec 3.0",
      icon: <LayoutDashboard size={20} />,
  };

  const primaryItem: SidebarNavItem = {
      id: "generate" as NavItem,
      label: "Rename Files",
      description: "Generate standardized filenames",
      icon: <Sparkles size={20} />,
  };

  const workspaceItems = [overviewItem, primaryItem];

  const advancedItems = [
    {
      id: "decode" as NavItem,
      label: "Decoder",
      description: "Inspect plate components",
      icon: <Binary size={20} />,
    },
    {
      id: "validate" as NavItem,
      label: "Validator",
      description: "Compliance & syntax check",
      icon: <ShieldCheck size={20} />,
    },
  ];

  const secondaryItems = [
    {
      id: "history" as NavItem,
      label: "History",
      description: "Session & cloud history",
      icon: <Clock size={20} />,
      badge: recentCount > 0 ? recentCount : undefined,
    },
    {
      id: "settings" as NavItem,
      label: "Settings",
      description: "Workspace & local preferences",
      icon: <Settings size={20} />,
    },
  ];

  const renderNavItem = (item: SidebarNavItem, nested = false) => {
    const isActive = activeNav === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectNav(item.id);
          if (isOpen) onClose();
        }}
        className={`sidebar-nav-item ${nested ? "sidebar-nav-item-nested" : ""} ${isActive ? "active" : ""}`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: isCollapsed ? "center" : "flex-start",
          gap: "12px",
          padding: isCollapsed ? "12px 0" : nested ? "9px 14px 9px 27px" : "10px 14px",
          borderRadius: "var(--radius-sm)",
          fontSize: nested ? "13px" : "14px",
          fontWeight: isActive ? 650 : 500,
          backgroundColor: isActive ? "var(--sidebar-item-active-bg)" : "transparent",
          color: isActive ? "var(--sidebar-item-active-text)" : "var(--sidebar-text)",
          borderLeft: isActive ? "3px solid var(--sidebar-item-active-bar)" : "3px solid transparent",
          transition: "all var(--transition-fast)",
          position: "relative",
          width: "100%",
          minHeight: "44px",
        }}
        title={isCollapsed ? `${item.label} — ${item.description}` : undefined}
        aria-label={item.label}
        aria-current={isActive ? "page" : undefined}
      >
        <span
          style={{
            color: isActive ? "var(--accent-teal-bright)" : "var(--sidebar-text-muted)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {item.icon}
        </span>

        <span className="sidebar-nav-label" style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap" }}>
          {item.label}
        </span>

        {item.badge !== undefined && (
          <span
            className="sidebar-badge"
            style={{
              fontSize: "11px",
              fontWeight: 700,
              padding: "1px 8px",
              borderRadius: "12px",
              backgroundColor: isActive ? "var(--accent-teal)" : "rgba(255, 255, 255, 0.12)",
              color: "#FFFFFF",
            }}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(10, 15, 22, 0.65)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            zIndex: 90,
          }}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Shell */}
      <aside
        id="app-sidebar"
        aria-label="Workspace Navigation"
        className={`app-sidebar-charcoal ${isCollapsed ? "sidebar-collapsed" : "sidebar-expanded"} ${isOpen ? "sidebar-mobile-open" : ""}`}
        style={{
          background: "linear-gradient(180deg, var(--sidebar-bg-top) 0%, var(--sidebar-bg-bottom) 100%)",
          borderRight: "1px solid var(--sidebar-border)",
          color: "var(--sidebar-text)",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          height: "100dvh",
          position: "sticky",
          top: 0,
          zIndex: 95,
          boxShadow: "var(--shadow-sidebar)",
          transition: "width var(--transition-normal), transform var(--transition-normal)",
          overflowX: "hidden",
        }}
      >
        {/* Brand Header */}
        <div
          className="sidebar-brand-header"
          style={{
            height: isCollapsed ? "auto" : "76px",
            padding: isCollapsed ? "14px 10px" : "0 18px",
            borderBottom: "1px solid var(--sidebar-border)",
            display: "flex",
            flexDirection: isCollapsed ? "column" : "row",
            alignItems: "center",
            justifyContent: isCollapsed ? "center" : "space-between",
            flexShrink: 0,
            gap: isCollapsed ? "10px" : "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: isCollapsed ? "center" : "flex-start",
              gap: "12px",
              cursor: "pointer",
              minWidth: 0,
            }}
            onClick={() => onSelectNav("overview")}
            title="OpenPlate Universal Standard"
          >
            <BrandLogo
              size={isCollapsed ? 28 : 36}
              variant="onDark"
              className="sidebar-brand-logo"
              style={{
                transition: "width var(--transition-fast), height var(--transition-fast)",
              }}
            />
            <div className="sidebar-brand-text" style={{ minWidth: 0, overflow: "hidden" }}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: "22px",
                  color: "#FFFFFF",
                  letterSpacing: "-0.03em",
                  lineHeight: 1.15,
                  whiteSpace: "nowrap",
                }}
              >
                OpenPlate
              </div>
              <div
                style={{
                  fontSize: "11px",
                  color: "var(--accent-teal-bright)",
                  fontWeight: 600,
                  letterSpacing: "0.02em",
                  whiteSpace: "nowrap",
                  textTransform: "uppercase",
                }}
              >
                Universal Standard
              </div>
            </div>
          </div>

          {/* Desktop Collapse / Expand Button */}
          <button
            onClick={onToggleCollapse}
            className="sidebar-toggle-btn"
            style={{
              padding: "7px",
              color: "var(--sidebar-text-muted)",
              borderRadius: "var(--radius-sm)",
              backgroundColor: "rgba(255, 255, 255, 0.04)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              transition: "all var(--transition-fast)",
            }}
            title={isCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>

          {/* Mobile Close Button */}
          <button
            onClick={onClose}
            className="sidebar-mobile-close-btn"
            style={{
              padding: "6px",
              color: "var(--sidebar-text-muted)",
              borderRadius: "var(--radius-sm)",
              display: "none",
            }}
            aria-label="Close menu drawer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Primary Navigation */}
        <nav
          style={{
            padding: "16px 12px",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            flexShrink: 0,
          }}
          aria-label="Main Navigation"
        >
          <span className="sidebar-section-label">Workspace</span>
          {workspaceItems.map((item) => renderNavItem(item))}

          <div className="sidebar-nav-group">
            <button
              type="button"
              className={`sidebar-nav-item sidebar-nav-group-toggle ${isAdvancedRoute ? "active" : ""}`}
              onClick={() => setAdvancedManuallyOpen((open) => !open)}
              aria-label="Advanced Tools"
              aria-expanded={isAdvancedOpen}
              aria-controls={isAdvancedOpen ? "advanced-tools-navigation" : undefined}
              title={isCollapsed ? "Advanced Tools" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: isCollapsed ? "center" : "flex-start",
                gap: "12px",
                padding: isCollapsed ? "12px 0" : "10px 14px",
                borderRadius: "var(--radius-sm)",
                fontSize: "14px",
                fontWeight: isAdvancedRoute ? 600 : 500,
                color: "var(--sidebar-text)",
                width: "100%",
                minHeight: "44px",
                textAlign: "left",
              }}
            >
              <span style={{ color: "var(--sidebar-text-muted)", display: "flex", flexShrink: 0 }}>
                <Wrench size={20} />
              </span>
              <span className="sidebar-nav-label" style={{ flex: 1, whiteSpace: "nowrap" }}>Advanced Tools</span>
              <ChevronRight
                className="sidebar-nav-label"
                size={15}
                aria-hidden="true"
                style={{ transform: isAdvancedOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 160ms ease" }}
              />
            </button>
            {isAdvancedOpen && (
              <div id="advanced-tools-navigation" className="sidebar-nav-subgroup" role="group" aria-label="Advanced Tools">
                {advancedItems.map((item) => renderNavItem(item, true))}
              </div>
            )}
          </div>

          <span className="sidebar-section-label sidebar-secondary-label">Personal</span>
          {secondaryItems.map((item) => renderNavItem(item))}
        </nav>

        {/* Spec 3.0 Format Card (Restyled for Dark Sidebar) */}
        <div className="sidebar-spec-card" style={{ padding: "0 14px", marginTop: "4px", marginBottom: "12px" }}>
          <div
            style={{
              padding: "12px 14px",
              backgroundColor: "rgba(255, 255, 255, 0.05)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "var(--radius-control)",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Shield size={13} color="var(--accent-teal-bright)" />
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "var(--accent-teal-bright)",
                }}
              >
                Spec 3.0 Standard
              </span>
            </div>
            <code
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                fontWeight: 600,
                color: "#FFFFFF",
                display: "block",
                wordBreak: "break-all",
                lineHeight: 1.4,
              }}
            >
              category_title_LANG_YYYY_MM_DD.ext
            </code>
            <div style={{ fontSize: "11px", color: "var(--sidebar-text-muted)", lineHeight: 1.3 }}>
              Deterministic · 3-letter Lang · YYYY_MM_DD
            </div>
          </div>
        </div>

        {/* Flexible spacer to pin bottom account */}
        <div style={{ flex: 1 }} />

        {/* Bottom Section: ONE Account Entry */}
        <div
          style={{
            padding: "14px 12px",
            borderTop: "1px solid var(--sidebar-border)",
            backgroundColor: "rgba(0, 0, 0, 0.2)",
            flexShrink: 0,
          }}
        >
          {user ? (
            <button
              onClick={onOpenAccount}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: isCollapsed ? "center" : "flex-start",
                gap: "10px",
                padding: "8px 10px",
                borderRadius: "var(--radius-control)",
                backgroundColor: "rgba(255, 255, 255, 0.06)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                transition: "all var(--transition-fast)",
                width: "100%",
                minHeight: "44px",
                color: "#FFFFFF",
              }}
              title={isCollapsed ? `Account: ${user.name || user.email}` : undefined}
              aria-label="Open Account Settings"
            >
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  backgroundColor: "var(--accent-teal)",
                  color: "#FFFFFF",
                  fontSize: "13px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "0 0 0 2px rgba(20, 184, 166, 0.3)",
                }}
              >
                {user.name ? user.name[0].toUpperCase() : user.email[0].toUpperCase()}
              </div>

              <div className="sidebar-account-info" style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#FFFFFF",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {user.name || user.email.split("@")[0]}
                </div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "var(--accent-teal-bright)",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <Cloud size={11} />
                  <span>{syncStatusLabel}</span>
                </div>
              </div>

              <ChevronRight className="sidebar-account-chevron" size={16} color="var(--sidebar-text-muted)" />
            </button>
          ) : (
            <button
              onClick={onOpenAuth}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: isCollapsed ? "center" : "flex-start",
                gap: "10px",
                padding: "10px 12px",
                borderRadius: "var(--radius-control)",
                backgroundColor: "rgba(20, 184, 166, 0.14)",
                border: "1px solid rgba(20, 184, 166, 0.3)",
                color: "#FFFFFF",
                fontSize: "13.5px",
                fontWeight: 600,
                transition: "all var(--transition-fast)",
                width: "100%",
                minHeight: "44px",
              }}
              title={isCollapsed ? "Sign In to OpenPlate" : undefined}
              aria-label="Sign In"
            >
              <LogIn size={18} color="var(--accent-teal-bright)" />
              <span className="sidebar-account-info">Sign In</span>
            </button>
          )}
        </div>

        {/* Responsive CSS for Breakpoints (1100px icon rail, 768px drawer) */}
        <style>{`
          .app-sidebar-charcoal {
            width: 272px;
          }
          .app-sidebar-charcoal.sidebar-collapsed {
            width: 76px;
          }
          .sidebar-collapsed .sidebar-brand-text,
          .sidebar-collapsed .sidebar-nav-label,
          .sidebar-collapsed .sidebar-badge,
          .sidebar-collapsed .sidebar-spec-card,
          .sidebar-collapsed .sidebar-account-info,
          .sidebar-collapsed .sidebar-account-chevron {
            display: none !important;
          }
          .sidebar-section-label {
            padding: 2px 14px 5px;
            color: var(--sidebar-text-muted);
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.09em;
            text-transform: uppercase;
          }
          .sidebar-secondary-label {
            margin-top: 8px;
          }
          .sidebar-nav-subgroup {
            display: flex;
            flex-direction: column;
            gap: 2px;
          }
          .sidebar-collapsed .sidebar-section-label {
            display: none;
          }
          .sidebar-nav-group-toggle:focus-visible {
            outline: 2px solid var(--accent-teal-bright);
            outline-offset: 2px;
          }

          /* Responsive Breakpoint: <1100px auto-collapse into 76px icon rail */
          @media (max-width: 1099px) and (min-width: 769px) {
            .app-sidebar-charcoal {
              width: 76px !important;
            }
            .sidebar-brand-header {
              height: auto !important;
              padding: 14px 10px !important;
              justify-content: center !important;
            }
            .sidebar-brand-logo {
              width: 34px !important;
              height: 34px !important;
            }
            .sidebar-brand-text,
            .sidebar-nav-label,
            .sidebar-badge,
            .sidebar-spec-card,
            .sidebar-account-info,
            .sidebar-account-chevron {
              display: none !important;
            }
            .sidebar-toggle-btn {
              display: none !important;
            }
          }

          /* Responsive Breakpoint: <768px slide-in drawer */
          @media (max-width: 768px) {
            .app-sidebar-charcoal {
              position: fixed !important;
              left: 0;
              top: 0;
              bottom: 0;
              width: 272px !important;
              transform: translateX(-100%);
              z-index: 100 !important;
              box-shadow: 8px 0 32px rgba(0, 0, 0, 0.4) !important;
            }
            .app-sidebar-charcoal.sidebar-mobile-open {
              transform: translateX(0) !important;
            }
            .sidebar-toggle-btn {
              display: none !important;
            }
            .sidebar-mobile-close-btn {
              display: inline-flex !important;
            }
            .sidebar-brand-text,
            .sidebar-nav-label,
            .sidebar-badge,
            .sidebar-spec-card,
            .sidebar-account-info,
            .sidebar-account-chevron {
              display: initial !important;
            }
          }

          .sidebar-nav-item:hover {
            background-color: var(--sidebar-item-hover) !important;
            transform: translateX(2px);
          }
          .sidebar-nav-item.active {
            box-shadow: inset 0 0 0 1px rgba(20, 184, 166, 0.08);
          }
          .sidebar-nav-item:focus-visible,
          .sidebar-toggle-btn:focus-visible,
          .sidebar-mobile-close-btn:focus-visible,
          .sidebar-account-button:focus-visible {
            outline: 2px solid var(--accent-teal-bright);
            outline-offset: 2px;
          }
          .sidebar-toggle-btn:hover,
          .sidebar-mobile-close-btn:hover,
          .sidebar-account-button:hover {
            background-color: rgba(255, 255, 255, 0.08) !important;
            color: #FFFFFF !important;
          }
          @media (prefers-reduced-motion: reduce) {
            .app-sidebar-charcoal,
            .sidebar-nav-item,
            .sidebar-toggle-btn,
            .sidebar-mobile-close-btn,
            .sidebar-account-button {
              transition: none !important;
              transform: none !important;
            }
          }
        `}</style>
      </aside>
    </>
  );
};

export default Sidebar;
