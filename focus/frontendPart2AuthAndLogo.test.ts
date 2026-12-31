import fs from "fs";
import path from "path";

const FRONTEND_DIR = path.resolve(__dirname, "../frontend");
const SRC_DIR = path.join(FRONTEND_DIR, "src");

describe("Part 2: Frontend OTP, Google Sign-In, Docs, and Brand Logo Integration", () => {
  test("new brand logo asset exists at frontend/public/brand/openplate-logo.png and is used via BrandLogo", () => {
    const brandLogoFile = path.join(FRONTEND_DIR, "public/brand/openplate-logo.png");
    expect(fs.existsSync(brandLogoFile)).toBe(true);

    const brandLogoComponent = fs.readFileSync(path.join(SRC_DIR, "components/BrandLogo.tsx"), "utf-8");
    expect(brandLogoComponent).toContain("/brand/openplate-logo.png");
    expect(brandLogoComponent).toContain('alt = "OpenPlate logo"');

    const sidebar = fs.readFileSync(path.join(SRC_DIR, "components/Sidebar.tsx"), "utf-8");
    const docsModal = fs.readFileSync(path.join(SRC_DIR, "components/DocsModal.tsx"), "utf-8");
    const authModal = fs.readFileSync(path.join(SRC_DIR, "components/AuthModal.tsx"), "utf-8");
    const accountModal = fs.readFileSync(path.join(SRC_DIR, "components/AccountDashboardModal.tsx"), "utf-8");

    expect(sidebar).toContain("<BrandLogo");
    expect(docsModal).toContain("<BrandLogo");
    expect(authModal).toContain("<BrandLogo");
    expect(accountModal).toContain("<BrandLogo");
  });

  test("AuthModal separates OpenPlate email OTP registration from Continue with Google and never exposes client secrets", () => {
    const authModal = fs.readFileSync(path.join(SRC_DIR, "components/AuthModal.tsx"), "utf-8");
    expect(authModal).toContain("requestEmailOtp");
    expect(authModal).toContain("verifyEmailOtp");
    expect(authModal).toContain("completeEmailOtpRegistration");
    expect(authModal).toContain("accounts.google.com/gsi/client");
    expect(authModal).toContain("Google Sign-In (Pending Setup)");
    expect(authModal).toContain('maxHeight: "min(90dvh, 660px)"');
    expect(authModal).toContain('overflowY: "auto"');
    expect(authModal).toContain("Offline naming and local tools remain 100% functional without signing in.");
    expect(authModal).not.toContain("GOOGLE_CLIENT_SECRET");
    expect(authModal).not.toContain("window.prompt");
  });

  test("DocsModal and .env.example document authentication while README keeps browser credentials private", () => {
    const docsModal = fs.readFileSync(path.join(SRC_DIR, "components/DocsModal.tsx"), "utf-8");
    expect(docsModal).toContain("OpenPlate Email Registration (OTP Verified)");
    expect(docsModal).toContain("Continue with Google");

    const authRouter = fs.readFileSync(path.resolve(__dirname, "../src/auth/authRouter.ts"), "utf-8");
    expect(authRouter).toContain('router.post("/api/v1/auth/otp/request"');
    expect(authRouter).toContain('router.post("/api/v1/auth/google"');

    const envExample = fs.readFileSync(path.resolve(__dirname, "../.env.example"), "utf-8");
    expect(envExample).toContain("EMAIL_FROM=");
    expect(envExample).toContain("RESEND_API_KEY=");
    expect(envExample).toContain("GOOGLE_CLIENT_ID=");

    const readme = fs.readFileSync(path.resolve(__dirname, "../README.md"), "utf-8");
    expect(readme).toContain("Do not put credentials or secrets in frontend environment variables.");
    expect(readme).not.toContain("GOOGLE_CLIENT_SECRET");
  });
});
