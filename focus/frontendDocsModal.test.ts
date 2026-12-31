import fs from "fs";
import path from "path";

const SRC_DIR = path.resolve(__dirname, "../frontend/src");

describe("Documentation modal lifecycle and scrolling", () => {
  const docsSource = fs.readFileSync(path.join(SRC_DIR, "components/DocsModal.tsx"), "utf-8");
  const appSource = fs.readFileSync(path.join(SRC_DIR, "App.tsx"), "utf-8");

  test("opens through the existing App state and closes through a real onClose callback", () => {
    expect(appSource).toContain("{showDocs && <DocsModal onClose={() => setShowDocs(false)} />}");
    expect(docsSource).toContain("onClick={requestClose}");
    expect(docsSource).toContain("if (event.key === \"Escape\"");
  });

  test("uses a fixed header and a single independently scrolling content region", () => {
    expect(docsSource).toContain('className="docs-modal-header"');
    expect(docsSource).toContain('className="docs-modal-content"');
    expect(docsSource).toContain('overflowY: "auto"');
    expect(docsSource).toContain('overscrollBehavior: "contain"');
    expect(docsSource).toContain('maxHeight: "calc(100dvh - 40px)"');
  });

  test("restores scroll styles, background inert state, listeners, and opener focus on cleanup", () => {
    expect(docsSource).toContain('body.style.overflow = "hidden"');
    expect(docsSource).toContain('root.style.overflow = "hidden"');
    expect(docsSource).toContain("body.style.overflow = previousBodyOverflow");
    expect(docsSource).toContain("root.style.overflow = previousRootOverflow");
    expect(docsSource).toContain('element.setAttribute("inert", "")');
    expect(docsSource).toContain('element.removeAttribute("inert")');
    expect(docsSource).toContain('window.removeEventListener("keydown", handleKeyDown)');
    expect(docsSource).toContain("opener.focus({ preventScroll: true })");
  });

  test("does not close when clicking inside the dialog", () => {
    expect(docsSource).toContain("onClick={(e) => e.stopPropagation()}");
  });
});
