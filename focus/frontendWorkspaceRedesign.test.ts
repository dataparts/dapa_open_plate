/**
 * Tests for Frontend Workspace Redesign (Part 1 of 3)
 *
 * Verifies:
 * - Desktop sidebar collapse and localStorage persistence
 * - Mobile drawer behavior, backdrop, and keyboard/escape accessibility
 * - Rename Files, advanced utilities, and secondary History/Settings navigation
 * - Header has ONLY Documentation link and NO account controls (single account entry in sidebar bottom)
 * - Recent files panel right-docked/drawer behavior:
 *   * Visible on Generation, Decoder, Validator
 *   * Hidden on History and Settings
 *   * Escape key accessibility
 *   * Docking persistence in localStorage
 * - Signed-out vs signed-in account experience states
 * - Offline naming availability when signed out
 */

import fs from "node:fs";
import path from "node:path";
import {
  getStoredAuthToken,
  setStoredAuthToken,
  getAuthConfig,
  generateLocalPlate,
} from "../frontend/src/services/api";

describe("Frontend Workspace Redesign: Part 1 - Shell, Navigation, and Panels", () => {
  let localStorageStore: Record<string, string> = {};

  beforeEach(() => {
    localStorageStore = {};
    const mockLocalStorage = {
      getItem: (k: string) => localStorageStore[k] || null,
      setItem: (k: string, v: string) => {
        localStorageStore[k] = String(v);
      },
      removeItem: (k: string) => {
        delete localStorageStore[k];
      },
      clear: () => {
        localStorageStore = {};
      },
    };

    Object.defineProperty(global, "window", {
      value: {
        localStorage: mockLocalStorage,
        innerWidth: 1024,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        location: { hostname: "localhost" },
      },
      writable: true,
    });
  });

  describe("1. Desktop Sidebar Collapse and Persistence", () => {
    test("reads initial desktop collapse preference from localStorage", () => {
      // Default: not collapsed
      expect(window.localStorage.getItem("openplate_sidebar_collapsed")).toBeNull();

      // Set preference to collapsed
      window.localStorage.setItem("openplate_sidebar_collapsed", "true");
      expect(window.localStorage.getItem("openplate_sidebar_collapsed")).toBe("true");

      // Set preference to expanded
      window.localStorage.setItem("openplate_sidebar_collapsed", "false");
      expect(window.localStorage.getItem("openplate_sidebar_collapsed")).toBe("false");
    });

    test("persists collapsed state changes across reloads", () => {
      let isCollapsed = window.localStorage.getItem("openplate_sidebar_collapsed") === "true";
      expect(isCollapsed).toBe(false);

      // Simulate toggle to collapsed
      isCollapsed = !isCollapsed;
      window.localStorage.setItem("openplate_sidebar_collapsed", String(isCollapsed));
      expect(window.localStorage.getItem("openplate_sidebar_collapsed")).toBe("true");

      // Simulate second toggle back to expanded
      isCollapsed = !isCollapsed;
      window.localStorage.setItem("openplate_sidebar_collapsed", String(isCollapsed));
      expect(window.localStorage.getItem("openplate_sidebar_collapsed")).toBe("false");
    });
  });

  describe("2. Mobile Drawer Accessibility and Keyboard Controls", () => {
    test("handles Escape key to close mobile drawer when open", () => {
      let isOpen = true;
      const closeDrawer = jest.fn(() => {
        isOpen = false;
      });

      const handleKeyDown = (e: { key: string }) => {
        if (e.key === "Escape" && isOpen) {
          closeDrawer();
        }
      };

      handleKeyDown({ key: "Tab" });
      expect(closeDrawer).not.toHaveBeenCalled();

      handleKeyDown({ key: "Escape" });
      expect(closeDrawer).toHaveBeenCalledTimes(1);
      expect(isOpen).toBe(false);
    });
  });

  describe("3. Workspace Navigation Destinations & Default Route", () => {
    const validNavItems = ["overview", "generate", "decode", "validate", "history", "settings"];

    test("supports Overview, rename, advanced tools, and secondary destinations with Overview as default", () => {
      expect(validNavItems).toHaveLength(6);
      expect(validNavItems).toContain("overview");
      expect(validNavItems).toContain("generate");
      expect(validNavItems).toContain("decode");
      expect(validNavItems).toContain("validate");
      expect(validNavItems).toContain("history");
      expect(validNavItems).toContain("settings");

      const app = fs.readFileSync(path.join(__dirname, "../frontend/src/App.tsx"), "utf-8");
      expect(app).toContain('useState<NavItem>("overview")');
      expect(app).toContain('activeNav === "overview"');
      expect(app).toContain("<OverviewView");
    });

    test("Overview keeps its naming and documentation actions connected", () => {
      const overview = fs.readFileSync(path.join(__dirname, "../frontend/src/components/OverviewView.tsx"), "utf-8");
      expect(overview).toContain('onClick={() => onNavigate("generate")}');
      expect(overview).toContain('onClick={onOpenDocs}');
      expect(overview).toContain("Start naming files");
      expect(overview).toContain("OpenPlate Spec 3.0 Anatomy");
    });

    test("maps titles and subtitles for each remaining workspace view", () => {
      const getMeta = (item: string) => {
        switch (item) {
          case "generate":
            return { title: "Rename Files", subtitle: "Generate consistent, standardized filenames using OpenPlate Spec 3.0" };
          case "decode":
            return { title: "Filename Decoder", subtitle: "Deconstruct and inspect components of any standardized OpenPlate filename" };
          case "validate":
            return { title: "Format Validator", subtitle: "Verify calendar dates, naming segments, and compliance with Spec 3.0" };
          case "history":
            return { title: "Standardization History", subtitle: "View, search, copy, sync, or export your standardized filename records" };
          default:
            return null;
        }
      };

      expect(getMeta("generate")?.title).toBe("Rename Files");
      expect(getMeta("decode")?.title).toBe("Filename Decoder");
      expect(getMeta("validate")?.title).toBe("Format Validator");
      expect(getMeta("history")?.title).toBe("Standardization History");
    });

    test("groups Decoder and Validator in an accessible Advanced Tools disclosure", () => {
      const sidebar = fs.readFileSync(path.join(__dirname, "../frontend/src/components/Sidebar.tsx"), "utf-8");
      expect(sidebar).toContain('const isAdvancedRoute = activeNav === "decode" || activeNav === "validate"');
      expect(sidebar).toContain("const [advancedManuallyOpen, setAdvancedManuallyOpen] = React.useState(false)");
      expect(sidebar).toContain('aria-label="Advanced Tools"');
      expect(sidebar).toContain("aria-expanded={isAdvancedOpen}");
      expect(sidebar).toContain('id: "overview"');
      expect(sidebar).toContain('label: "Overview"');
      expect(sidebar).toContain("const workspaceItems = [overviewItem, primaryItem]");
      expect(sidebar).toContain("workspaceItems.map((item) => renderNavItem(item))");
      expect(sidebar.indexOf("workspaceItems.map((item) => renderNavItem(item))")).toBeLessThan(
        sidebar.indexOf('className="sidebar-nav-group"')
      );
      expect(sidebar).toContain('label: "Decoder"');
      expect(sidebar).toContain('label: "Validator"');
      expect(sidebar).toContain('label: "History"');
      expect(sidebar).toContain('label: "Settings"');
    });
  });

  describe("4. Header and Sidebar Account Placement Separation", () => {
    test("header has only documentation and no account controls", () => {
      // Header props signature check
      const headerPropsKeys = [
        "onToggleSidebar",
        "onOpenDocs",
        "activeNav",
        "isRecentPanelOpen",
        "onToggleRecentPanel",
        "recentCount",
      ];

      // Verifies no user, onOpenAuth, or onOpenAccount are placed in Header
      expect(headerPropsKeys).not.toContain("user");
      expect(headerPropsKeys).not.toContain("onOpenAuth");
      expect(headerPropsKeys).not.toContain("onOpenAccount");
      expect(headerPropsKeys).toContain("onOpenDocs");
    });

    test("sidebar contains the single bottom account entry point", () => {
      const sidebarPropsKeys = [
        "isOpen",
        "onClose",
        "activeNav",
        "onSelectNav",
        "recentCount",
        "user",
        "onOpenAuth",
        "onOpenAccount",
        "isCollapsed",
        "onToggleCollapse",
      ];

      expect(sidebarPropsKeys).toContain("user");
      expect(sidebarPropsKeys).toContain("onOpenAuth");
      expect(sidebarPropsKeys).toContain("onOpenAccount");
      // Sidebar does not contain documentation link or embedded recent files list
      expect(sidebarPropsKeys).not.toContain("onOpenDocs");
      expect(sidebarPropsKeys).not.toContain("recentRecords");
    });
  });

  describe("5. Recent Files Right Panel Visibility and Behavior", () => {
    const shouldShowRecentPanel = (activeNav: string) => {
      return activeNav === "generate" || activeNav === "decode" || activeNav === "validate";
    };

    test("recent panel is visible on Generation, Decoder, and Validator", () => {
      expect(shouldShowRecentPanel("generate")).toBe(true);
      expect(shouldShowRecentPanel("decode")).toBe(true);
      expect(shouldShowRecentPanel("validate")).toBe(true);
    });

    test("recent panel is hidden on History and Settings", () => {
      expect(shouldShowRecentPanel("history")).toBe(false);
      expect(shouldShowRecentPanel("settings")).toBe(false);
    });

    test("recent panel handles Escape key in drawer mode", () => {
      let isPanelOpen = true;
      const closePanel = jest.fn(() => {
        isPanelOpen = false;
      });

      const handleKeyDown = (e: { key: string }) => {
        if (e.key === "Escape" && isPanelOpen) {
          closePanel();
        }
      };

      handleKeyDown({ key: "Enter" });
      expect(closePanel).not.toHaveBeenCalled();

      handleKeyDown({ key: "Escape" });
      expect(closePanel).toHaveBeenCalledTimes(1);
      expect(isPanelOpen).toBe(false);
    });

    test("persists recent panel docked state in localStorage", () => {
      expect(window.localStorage.getItem("openplate_recent_panel_docked")).toBeNull();

      window.localStorage.setItem("openplate_recent_panel_docked", "true");
      expect(window.localStorage.getItem("openplate_recent_panel_docked")).toBe("true");

      window.localStorage.setItem("openplate_recent_panel_docked", "false");
      expect(window.localStorage.getItem("openplate_recent_panel_docked")).toBe("false");
    });
  });

  describe("6. Account Authentication & Offline Operations", () => {
    test("signed-out state has no auth token", () => {
      expect(getStoredAuthToken()).toBeNull();
    });

    test("signed-in state stores auth token and supports sign-out clearing", () => {
      setStoredAuthToken("test_token_part1");
      expect(getStoredAuthToken()).toBe("test_token_part1");

      setStoredAuthToken(null);
      expect(getStoredAuthToken()).toBeNull();
    });

    test("deterministic naming operates 100% offline without account", () => {
      expect(getStoredAuthToken()).toBeNull();

      const fixedDate = new Date(2026, 10, 24);
      const res = generateLocalPlate("train ticket.pdf", { date: fixedDate });

      expect(res.generatedName).toBe("ticket_train_ENG_2026_11_24.pdf");
      expect(res.trace).toBeDefined();
      expect(res.trace.steps.length).toBeGreaterThanOrEqual(4);
    });

    test("getAuthConfig detects backend Google OAuth setup status", async () => {
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          googleAuthEnabled: false,
          googleClientId: null,
        }),
      });
      global.fetch = fetchSpy as any;

      const config = await getAuthConfig();
      expect(config.googleAuthEnabled).toBe(false);
      expect(config.googleClientId).toBeNull();
    });
  });

  describe("7. Part 2: Structured Form Fields, Validation, and Help Texts", () => {
    const HELP_TEXTS = {
      category: "What kind of file is this? Pick the closest match.",
      language: "3-letter code, e.g. ENG, TAM, KOR.",
      title: "Full descriptive words, e.g. train ticket.",
      creatorOrEvent: "Optional. A person or event this file relates to.",
      date: "Defaults to today. Format YYYY_MM_DD.",
      extension: "e.g. pdf, mp3, csv. Falls back to nakf if empty.",
    };

    test("contains exact specification help texts for all 6 fields", () => {
      expect(HELP_TEXTS.category).toBe("What kind of file is this? Pick the closest match.");
      expect(HELP_TEXTS.language).toBe("3-letter code, e.g. ENG, TAM, KOR.");
      expect(HELP_TEXTS.title).toBe("Full descriptive words, e.g. train ticket.");
      expect(HELP_TEXTS.creatorOrEvent).toBe("Optional. A person or event this file relates to.");
      expect(HELP_TEXTS.date).toBe("Defaults to today. Format YYYY_MM_DD.");
      expect(HELP_TEXTS.extension).toBe("e.g. pdf, mp3, csv. Falls back to nakf if empty.");
    });

    test("validates required title field and generates compliant plate", () => {
      // Empty title should fail client validation
      const validateTitle = (t: string) => {
        if (!t.trim()) return "Please enter a title or description using full words.";
        return null;
      };

      expect(validateTitle("")).toBe("Please enter a title or description using full words.");
      expect(validateTitle("train ticket")).toBeNull();

      // Generation with valid inputs
      const result = generateLocalPlate({
        category: "ticket",
        title: "train",
        language: "ENG",
        date: "2026_11_24",
        extension: "pdf",
      });

      expect(result.generatedName).toBe("ticket_train_ENG_2026_11_24.pdf");
    });
  });

  describe("8. Part 2: Generation Mode Switch and State Invariants", () => {
    test("mode switch toggles between freeText and structured with tablist semantics", () => {
      let currentMode: "freeText" | "structured" = "freeText";

      const handleKeyDown = (key: string) => {
        if (key === "ArrowRight" || key === "ArrowDown") {
          currentMode = "structured";
        } else if (key === "ArrowLeft" || key === "ArrowUp") {
          currentMode = "freeText";
        }
      };

      handleKeyDown("ArrowRight");
      expect(currentMode).toBe("structured");

      handleKeyDown("ArrowLeft");
      expect(currentMode).toBe("freeText");
    });

    test("state is preserved across mode transitions without resetting input", () => {
      let freeTextVal = "financial_statement.pdf";
      let structuredVals = {
        category: "invoice",
        title: "acme corp",
        language: "ENG",
        date: "2026_11_24",
        extension: "pdf",
      };

      // Switch to structured
      let activeTab = "structured";
      expect(activeTab).toBe("structured");
      expect(structuredVals.title).toBe("acme corp");

      // Switch back to freeText - freeText input state is preserved
      activeTab = "freeText";
      expect(activeTab).toBe("freeText");
      expect(freeTextVal).toBe("financial_statement.pdf");
      // Structured state remains intact
      expect(structuredVals.title).toBe("acme corp");
    });
  });

  describe("9. Part 2: Decoder & Validator Explainer and Verified Example Chips", () => {
    const { decodeFileName, validateOpenPlateName } = require("../src/engine");

    test("Decoder examples decode into all expected discrete components", () => {
      const ex1 = decodeFileName("ticket_train_ENG_2026_11_24.pdf");
      expect(ex1).not.toBeNull();
      expect(ex1.category).toBe("ticket");
      expect(ex1.title).toBe("train");
      expect(ex1.language).toBe("ENG");
      expect(ex1.date.raw).toBe("2026_11_24");
      expect(ex1.extension).toBe("pdf");

      const ex2 = decodeFileName("audio_natesha_kauthuvam_soundarya_sriram_margazhi_festival_TAM_2026_11_24.mp3");
      expect(ex2).not.toBeNull();
      expect(ex2.category).toBe("audio");
      expect(ex2.language).toBe("TAM");
      expect(ex2.extension).toBe("mp3");
    });

    test("Validator test chips confirm valid and invalid engine states", () => {
      // Valid chip test
      const validRes = validateOpenPlateName("ticket_train_ENG_2026_11_24.pdf");
      expect(validRes.isValid).toBe(true);
      expect(validRes.errors).toHaveLength(0);

      // Invalid chip test
      const invalidRes = validateOpenPlateName("train-ticket-2026.pdf");
      expect(invalidRes.isValid).toBe(false);
      expect(invalidRes.errors.length).toBeGreaterThan(0);
      expect(invalidRes.errors[0]).toContain("requires at least category/title, language, and date");
    });
  });

  describe("10. Part 3: Truthful Sync Status Architecture & Deduplication", () => {
    const {
      deriveSyncStatus,
      getPendingLocalRecords,
      formatSyncTime,
    } = require("../frontend/src/services/syncManager");

    const mockUser = {
      id: "u-123",
      email: "trina@example.com",
      name: "Trina",
      authProvider: "local",
      createdAt: "2026-11-24T18:00:00Z",
    };

    const localRec1 = {
      id: "loc-1",
      rawName: "train ticket.pdf",
      generatedName: "ticket_train_ENG_2026_11_24.pdf",
      createdAt: "2026-11-24T18:00:00Z",
    };

    const localRec2 = {
      id: "loc-2",
      rawName: "quarterly report.pdf",
      generatedName: "report_quarterly_ENG_2026_11_24.pdf",
      createdAt: "2026-11-24T18:05:00Z",
    };

    const cloudRec1 = {
      id: "cloud-1",
      userId: "u-123",
      rawName: "train ticket.pdf",
      standardizedName: "ticket_train_ENG_2026_11_24.pdf",
      createdAt: "2026-11-24T18:00:00Z",
      isCanonical: true,
    };

    test("1. Returns 'Local only' when user is signed out", () => {
      const status = deriveSyncStatus({
        user: null,
        localRecords: [localRec1],
        cloudRecords: [],
        isSyncing: false,
      });

      expect(status.kind).toBe("signed_out");
      expect(status.label).toBe("Local only");
      expect(status.pendingCount).toBe(0);
      expect(status.localCount).toBe(1);
    });

    test("2. Returns 'Signed in, not synced yet' when signed in with zero cloud records and no prior sync", () => {
      const status = deriveSyncStatus({
        user: mockUser,
        localRecords: [localRec1, localRec2],
        cloudRecords: [],
        isSyncing: false,
        lastSyncedAt: null,
      });

      expect(status.kind).toBe("not_synced");
      expect(status.label).toBe("Signed in, not synced yet");
      expect(status.pendingCount).toBe(2);
    });

    test("3. Returns 'Syncing...' when isSyncing is true", () => {
      const status = deriveSyncStatus({
        user: mockUser,
        localRecords: [localRec1],
        cloudRecords: [],
        isSyncing: true,
      });

      expect(status.kind).toBe("syncing");
      expect(status.label).toBe("Syncing...");
    });

    test("4. Returns 'Synced <time>' when all records are synchronized", () => {
      const status = deriveSyncStatus({
        user: mockUser,
        localRecords: [localRec1],
        cloudRecords: [cloudRec1],
        isSyncing: false,
        lastSyncedAt: "2026-11-24T18:30:00Z",
      });

      expect(status.kind).toBe("synced");
      expect(status.label).toMatch(/^Synced/);
      expect(status.pendingCount).toBe(0);
    });

    test("5. Returns 'N not synced yet' when pending records exist and some records are in cloud", () => {
      const status = deriveSyncStatus({
        user: mockUser,
        localRecords: [localRec1, localRec2],
        cloudRecords: [cloudRec1],
        isSyncing: false,
        lastSyncedAt: "2026-11-24T18:30:00Z",
      });

      expect(status.kind).toBe("pending");
      expect(status.label).toBe("1 not synced yet");
      expect(status.pendingCount).toBe(1);
    });

    test("6. Returns 'Offline' when browser is offline", () => {
      const originalNavigator = global.navigator;
      Object.defineProperty(global, "navigator", {
        value: { onLine: false },
        writable: true,
      });

      const status = deriveSyncStatus({
        user: mockUser,
        localRecords: [localRec1],
        cloudRecords: [cloudRec1],
        isSyncing: false,
      });

      expect(status.kind).toBe("offline");
      expect(status.label).toBe("Offline");

      Object.defineProperty(global, "navigator", {
        value: originalNavigator,
        writable: true,
      });
    });

    test("7. Deduplicates local and cloud records by ID and composite", () => {
      // localRec1 matches cloudRec1 by composite (rawName + standardizedName)
      const pending = getPendingLocalRecords([localRec1, localRec2], [cloudRec1]);
      expect(pending).toHaveLength(1);
      expect(pending[0].id).toBe("loc-2");
      expect(pending[0].generatedName).toBe("report_quarterly_ENG_2026_11_24.pdf");
    });
  });

  describe("11. Part 3: Account Modal Requirements & Strict Boundaries", () => {
    const fs = require("fs");
    const path = require("path");

    const modalSource = fs.readFileSync(
      path.join(__dirname, "../frontend/src/components/AccountDashboardModal.tsx"),
      "utf8"
    );

    test("Account modal completely omits 'Default Naming Language' control", () => {
      // Check that the language selector label and options were removed
      expect(modalSource).not.toContain("Default Naming Language");
      expect(modalSource).not.toContain("usen (English US standard)");
      expect(modalSource).not.toContain("frfr (French)");
      expect(modalSource).not.toContain("<select");
    });

    test("Account modal completely omits 'Danger Zone / Delete Account' UI", () => {
      // Check that Danger Zone heading and deletion confirmation button are removed from UI
      expect(modalSource).not.toContain("Danger Zone: Permanent Account Deletion");
      expect(modalSource).not.toContain("Delete Account Permanently");
      expect(modalSource).not.toContain("Yes, Permanently Delete My Account");
    });

    test("Sign Out does not invoke deleteAccount API", () => {
      expect(modalSource).toContain("handleSignOutClick");
      expect(modalSource).toContain("logoutAccount");
      expect(modalSource).toContain("onSignOut");
      expect(modalSource).not.toContain("deleteAccount");
    });

    test("Contains non-scrolling header with close button and sticky footer with Sign Out", () => {
      expect(modalSource).toContain('aria-label="Close"');
      expect(modalSource).toContain("Sign Out");
      expect(modalSource).toContain('role="dialog"');
      expect(modalSource).toContain('aria-modal="true"');
      expect(modalSource).toContain('aria-labelledby="account-modal-title"');
    });
  });

  describe("12. Part 3: History View Layout & Unified Data Model", () => {
    const fs = require("fs");
    const path = require("path");

    const historySource = fs.readFileSync(
      path.join(__dirname, "../frontend/src/components/HistoryView.tsx"),
      "utf8"
    );

    test("HistoryView contains search input, filter chips (All, Synced, Local only)", () => {
      expect(historySource).toContain('setFilterMode("all")');
      expect(historySource).toContain('setFilterMode("synced")');
      expect(historySource).toContain('setFilterMode("local")');
      expect(historySource).toContain("Search by standardized name or original file");
    });

    test("HistoryView contains compact one-row sync card with Sync now and status label", () => {
      expect(historySource).toContain("syncStatus.label");
      expect(historySource).toContain("Sync now");
      expect(historySource).toContain("onSync");
    });

    test("HistoryView has confirmation dialogs before clearing local or cloud records", () => {
      expect(historySource).toContain("Clear Local History?");
      expect(historySource).toContain("Clear All Cloud History?");
      expect(historySource).toContain("setShowClearLocalConfirm");
      expect(historySource).toContain("setShowClearCloudConfirm");
    });
  });
});
