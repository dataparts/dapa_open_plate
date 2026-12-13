import * as fs from "fs";
import * as path from "path";

function parseCssVars(css: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const regex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(css)) !== null) {
    vars[match[1]] = match[2].trim();
  }
  return vars;
}

describe("D5: Extension Design Tokens Drift Guard", () => {
  const frontendCss = fs.readFileSync(
    path.resolve(__dirname, "../frontend/src/index.css"),
    "utf-8"
  );
  const extTokensCss = fs.readFileSync(
    path.resolve(__dirname, "../extension/src/styles/tokens.css"),
    "utf-8"
  );

  const frontendVars = parseCssVars(frontendCss);
  const extVars = parseCssVars(extTokensCss);

  const SHARED_TOKENS = [
    "--bg-workspace",
    "--workspace-dot",
    "--bg-card-solid",
    "--bg-surface-subtle",
    "--bg-surface-hover",
    "--sidebar-bg-top",
    "--sidebar-bg-bottom",
    "--sidebar-border",
    "--sidebar-text",
    "--sidebar-text-muted",
    "--accent-teal",
    "--accent-teal-bright",
    "--accent-teal-soft",
    "--accent-cyan-soft",
    "--brand-navy",
    "--brand-navy-deep",
    "--border-default",
    "--border-subtle",
    "--border-focus",
    "--text-primary",
    "--text-on-dark",
    "--status-success-bg",
    "--status-success-border",
    "--status-success-text",
    "--status-error-bg",
    "--status-error-border",
    "--status-error-text",
    "--status-warning-bg",
    "--status-warning-border",
    "--status-warning-text",
    "--status-info-bg",
    "--status-info-border",
    "--status-info-text",
    "--radius-control",
    "--radius-sm",
    "--radius-pill",
    "--font-sans",
    "--font-mono",
  ];

  test("shared color, radius, and typography tokens match frontend/src/index.css", () => {
    const diffs: string[] = [];
    for (const token of SHARED_TOKENS) {
      if (extVars[token] !== frontendVars[token]) {
        diffs.push(`${token}: extension="${extVars[token]}" vs frontend="${frontendVars[token]}"`);
      }
    }
    expect(diffs).toEqual([]);
  });

  test("muted-text AA override is explicitly preserved", () => {
    expect(extVars["--text-muted"]).toBe("#4B5563");
    expect(frontendVars["--text-muted"]).toBe("#94A3B8");
  });
});
