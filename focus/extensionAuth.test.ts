/**
 * Phase 4, Task 4.4 — Extension Authentication Tests
 */

import request from "supertest";
import fs from "node:fs";
import path from "node:path";
import app from "../src/index";
import { clearAuthAndHistory, findSessionByToken } from "../src/db";
import { ExtensionAuthService } from "../extension/src/auth/extensionAuth";
import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";

describe("Phase 4, Task 4.4 — Extension Authentication & Safe Session Handling", () => {
    let testStorage: ExtensionStorageService;
    let authService: ExtensionAuthService;

    beforeEach(async () => {
        clearAuthAndHistory();
        testStorage = new ExtensionStorageService();
        authService = new ExtensionAuthService();

        // Seed an account
        await request(app)
            .post("/api/v1/auth/register")
            .send({
                email: "extuser@example.com",
                password: "SecureExtensionPass123!",
                name: "Extension User",
            });
    });

    describe("Backend Extension Authentication Endpoints", () => {
        test("POST /api/v1/auth/extension/login issues session with clientType 'extension' and op_ext_ token", async () => {
            const res = await request(app)
                .post("/api/v1/auth/extension/login")
                .send({
                    email: "extuser@example.com",
                    password: "SecureExtensionPass123!",
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.clientType).toBe("extension");
            expect(res.body.session.token).toMatch(/^op_ext_/);
            expect(res.body.user.email).toBe("extuser@example.com");

            const inDb = findSessionByToken(res.body.session.token);
            expect(inDb?.clientType).toBe("extension");
        });

        test("GET /api/v1/auth/extension/session returns active session status and profile", async () => {
            const loginRes = await request(app)
                .post("/api/v1/auth/extension/login")
                .send({
                    email: "extuser@example.com",
                    password: "SecureExtensionPass123!",
                });

            const token = loginRes.body.session.token;

            const sessionRes = await request(app)
                .get("/api/v1/auth/extension/session")
                .set("Authorization", `Bearer ${token}`);

            expect(sessionRes.status).toBe(200);
            expect(sessionRes.body.authenticated).toBe(true);
            expect(sessionRes.body.clientType).toBe("extension");
            expect(sessionRes.body.user.email).toBe("extuser@example.com");
        });

        test("POST /api/v1/auth/extension/logout terminates session", async () => {
            const loginRes = await request(app)
                .post("/api/v1/auth/extension/login")
                .send({
                    email: "extuser@example.com",
                    password: "SecureExtensionPass123!",
                });

            const token = loginRes.body.session.token;

            const logoutRes = await request(app)
                .post("/api/v1/auth/extension/logout")
                .set("Authorization", `Bearer ${token}`);

            expect(logoutRes.status).toBe(200);
            expect(logoutRes.body.success).toBe(true);

            // Re-check session
            const checkRes = await request(app)
                .get("/api/v1/auth/extension/session")
                .set("Authorization", `Bearer ${token}`);
            expect(checkRes.status).toBe(401);
        });
    });

    describe("Extension Client-Side Storage & Expiry Behavior", () => {
        test("ExtensionStorageService stores and retrieves active auth session", async () => {
            const session = {
                token: "op_ext_test_token_123",
                expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
                user: {
                    id: "user-1",
                    email: "test@example.com",
                    name: "Test",
                    authProvider: "local",
                },
            };

            await testStorage.setAuthSession(session);
            const retrieved = await testStorage.getAuthSession();
            expect(retrieved).not.toBeNull();
            expect(retrieved?.token).toBe("op_ext_test_token_123");
            expect(retrieved?.user.email).toBe("test@example.com");
        });

        test("ExtensionStorageService automatically clears expired auth sessions", async () => {
            const expiredSession = {
                token: "op_ext_expired_token",
                expiresAt: new Date(Date.now() - 3600 * 1000).toISOString(), // 1 hour ago
                user: {
                    id: "user-2",
                    email: "expired@example.com",
                    name: "Expired User",
                    authProvider: "local",
                },
            };

            await testStorage.setAuthSession(expiredSession);

            // Accessing getAuthSession auto-detects expiry, wipes it from storage, and returns null
            const retrieved = await testStorage.getAuthSession();
            expect(retrieved).toBeNull();

            // Verify settings storage is now clean
            const settings = await testStorage.getSettings();
            expect(settings.authSession).toBeNull();
        });

        test("clearAuthSession wipes stored token without affecting other settings", async () => {
            await testStorage.saveSettings({ globalMode: "auto" });
            await testStorage.setAuthSession({
                token: "token-to-clear",
                expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
                user: { id: "u-3", email: "clear@example.com", authProvider: "local" },
            });

            await testStorage.clearAuthSession();
            expect(await testStorage.getAuthSession()).toBeNull();

            const settings = await testStorage.getSettings();
            expect(settings.globalMode).toBe("auto"); // Preserved!
        });
    });

    describe("Offline Usability & No Secrets Invariant", () => {
        test("offline / signed-out naming remains 100% operational", () => {
            // Builder operates purely locally
            const builder = new DownloadContextBuilder();
            const context = builder.buildContext({
                url: "https://example.com/invoice.pdf",
                originalFilename: "october_invoice.pdf",
                downloadDate: "2026-10-23",
            });

            expect(context.standardizedName).toBe("exmp_octb_invc_usen_2026_10_23.pdf");
            expect(context.isCanonical).toBe(true);
        });

        test("extension source files contain NO embedded permanent secrets or API keys", () => {
            const extSrcDir = path.resolve(__dirname, "../extension/src");
            const files = fs.readdirSync(extSrcDir, { recursive: true }) as string[];

            const prohibitedPatterns = [
                /client_secret/i,
                /api_key\s*=\s*['"][a-zA-Z0-9_\-]{16,}['"]/i,
                /secret\s*=\s*['"][a-zA-Z0-9_\-]{16,}['"]/i,
                /bearer\s+[a-zA-Z0-9_\-]{20,}/i,
            ];

            for (const file of files) {
                const fullPath = path.join(extSrcDir, file);
                if (fs.statSync(fullPath).isFile() && (file.endsWith(".ts") || file.endsWith(".json"))) {
                    const content = fs.readFileSync(fullPath, "utf-8");
                    for (const pattern of prohibitedPatterns) {
                        expect(content).not.toMatch(pattern);
                    }
                }
            }
        });
    });
});
