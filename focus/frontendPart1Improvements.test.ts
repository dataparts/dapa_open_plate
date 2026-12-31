import fs from "fs";
import path from "path";

const FRONTEND_DIR = path.resolve(__dirname, "../frontend/src");

function readComponent(relPath: string): string {
  return fs.readFileSync(path.join(FRONTEND_DIR, relPath), "utf-8");
}

describe("Part 1 Frontend Structure and Experience Improvements", () => {
  test("Sidebar includes settings nav item and stacks brand header when collapsed to avoid overlap", () => {
    const sidebar = readComponent("components/Sidebar.tsx");
    expect(sidebar).toContain('label: "Overview"');
    expect(sidebar).toContain("const workspaceItems = [overviewItem, primaryItem]");
    expect(sidebar).toContain('"settings"');
    expect(sidebar).toContain('label: "Settings"');
    expect(sidebar).toContain('flexDirection: isCollapsed ? "column" : "row"');
    expect(sidebar).toContain('size={isCollapsed ? 28 : 36}');
    expect(sidebar).toContain('variant="onDark"');
  });

  test("Header includes settings metadata and keeps Documentation as the only top-bar doc entry", () => {
    const header = readComponent("components/Header.tsx");
    expect(header).toContain('case "settings":');
    expect(header).toContain('title: "Settings"');
    expect(header).not.toContain("onOpenAuth");
    expect(header).not.toContain("onOpenAccount");
  });

  test("SettingsView exists with workspace toggles, local privacy actions, and no default language setting", () => {
    const settings = readComponent("components/SettingsView.tsx");
    expect(settings).toContain("Workspace");
    expect(settings).toContain("Show Recent Files panel");
    expect(settings).toContain("Compact navigation sidebar");
    expect(settings).toContain("Export Local History");
    expect(settings).toContain("Clear Local History");
    expect(settings).not.toContain("Default Naming Language");
    expect(settings).not.toContain("Delete Account Permanently");
  });

  test("App prioritizes single-file renaming while retaining batch upload and secondary views", () => {
    const app = readComponent("App.tsx");
    const generateSection = app.slice(
      app.indexOf("VIEW: RENAME FILES"),
      app.indexOf("VIEW: DECODER")
    );
    const uploaderIdx = generateSection.indexOf("<FileUploader");
    const formIdx = generateSection.indexOf("<FilenameForm");
    expect(uploaderIdx).toBeGreaterThan(-1);
    expect(formIdx).toBeGreaterThan(-1);
    expect(generateSection).toContain('className="batch-rename-section"');
    expect(generateSection).toContain('className="generation-input-panel"');
    expect(readComponent("index.css")).toMatch(/\.generation-input-panel\s*\{\s*order:\s*2;/);
    expect(readComponent("index.css")).toMatch(/\.batch-rename-section\s*\{\s*order:\s*4;/);
    expect(generateSection).toContain('Rename your <span className="gradient-phrase">files.</span>');
    expect(generateSection).toContain("Generate consistent, standardized filenames using OpenPlate Spec 3.0.");
    expect(readComponent("index.css")).toContain(".generation-mode-tabs > button");
    expect(readComponent("index.css")).toContain(".batch-rename-section");
    expect(readComponent("index.css")).toContain("@media (max-width: 639px)");

    expect(app).toContain('maxWidth: "840px", margin: "0 auto"');
    expect(app).toContain('activeNav === "settings"');
    expect(app).toContain("<SettingsView");
    expect(app).toContain('key={activeNav}');
  });

  test("FileUploader supports selectedCount, empty/drag/selected states, and an accessible Choose files button", () => {
    const uploader = readComponent("components/FileUploader.tsx");
    expect(uploader).toContain("selectedCount = 0");
    expect(uploader).toContain("Drop files here to standardize");
    expect(uploader).toContain("Release to add files");
    expect(uploader).toContain("selected for standardization");
    expect(uploader).toContain("Choose files");
    expect(uploader).toContain("Choose more files");
  });

  test("FilenameForm uses compact 42px input height while preserving flex width", () => {
    const form = readComponent("components/FilenameForm.tsx");
    expect(form).toContain('minHeight: "42px"');
    expect(form).toContain("flex: 1");
  });

  test("AuthModal disables Google Sign-In when not configured and shows truthful pending status", () => {
    const authModal = readComponent("components/AuthModal.tsx");
    expect(authModal).toContain("disabled");
    expect(authModal).toContain("Google Sign-In (Pending Setup)");
  });

  test("AccountDashboardModal omits permanent account deletion, default naming language, and duplicate docs button", () => {
    const accountModal = readComponent("components/AccountDashboardModal.tsx");
    expect(accountModal).not.toContain("Delete Account Permanently");
    expect(accountModal).not.toContain("Default Naming Language");
    expect(accountModal).not.toContain("View Documentation &amp; Specification");
    expect(accountModal).toContain("Sign Out");
  });
});
