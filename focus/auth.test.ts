/**
 * Phase 4, Task 4.1 — Authentication Endpoints & Flow Tests
 */

import request from "supertest";
import app from "../src/index";
import { clearAuthAndHistory, createSession, findUserByEmail } from "../src/db";

describe("Phase 4, Task 4.1 — Authentication System", () => {
    beforeEach(() => {
        clearAuthAndHistory();
    });

    describe("POST /api/v1/auth/register", () => {
        test("successfully creates a new account with valid email and password", async () => {
            const res = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "alice@example.com",
                    password: "SecurePassword123!",
                    name: "Alice Builder",
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.user).toBeDefined();
            expect(res.body.user.email).toBe("alice@example.com");
            expect(res.body.user.name).toBe("Alice Builder");
            expect(res.body.user.authProvider).toBe("local");
            expect(res.body.user.passwordHash).toBeUndefined(); // Never expose hash!
            expect(res.body.session).toBeDefined();
            expect(res.body.session.token).toMatch(/^op_sess_/);
            expect(res.body.session.expiresAt).toBeDefined();
        });

        test("rejects invalid email formats", async () => {
            const res = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "not-an-email",
                    password: "ValidPassword123",
                });

            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe("INVALID_EMAIL");
        });

        test("rejects weak password shorter than 8 characters", async () => {
            const res = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "weak@example.com",
                    password: "short",
                });

            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe("WEAK_PASSWORD");
        });

        test("rejects duplicate registration with 409 Conflict", async () => {
            await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "duplicate@example.com",
                    password: "SecurePassword123!",
                });

            const duplicateRes = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "DUPLICATE@EXAMPLE.COM", // case-insensitive duplicate
                    password: "DifferentPassword456!",
                });

            expect(duplicateRes.status).toBe(409);
            expect(duplicateRes.body.error.code).toBe("EMAIL_EXISTS");
        });
    });

    describe("POST /api/v1/auth/login", () => {
        beforeEach(async () => {
            await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "loginuser@example.com",
                    password: "CorrectPassword123!",
                    name: "Login User",
                });
        });

        test("successfully logs in with valid credentials", async () => {
            const res = await request(app)
                .post("/api/v1/auth/login")
                .send({
                    email: "loginuser@example.com",
                    password: "CorrectPassword123!",
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.session.token).toBeDefined();
            expect(res.body.user.email).toBe("loginuser@example.com");
        });

        test("fails login with incorrect password", async () => {
            const res = await request(app)
                .post("/api/v1/auth/login")
                .send({
                    email: "loginuser@example.com",
                    password: "WrongPassword999!",
                });

            expect(res.status).toBe(401);
            expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
        });

        test("fails login with non-existent email", async () => {
            const res = await request(app)
                .post("/api/v1/auth/login")
                .send({
                    email: "nobody@example.com",
                    password: "AnyPassword123!",
                });

            expect(res.status).toBe(401);
            expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
        });
    });

    describe("POST /api/v1/auth/google", () => {
        test("authenticates and creates user with mock Google ID token in test environment", async () => {
            const mockToken = "mock_google_sub98765_newgoogleuser@gmail.com";
            const res = await request(app)
                .post("/api/v1/auth/google")
                .send({ idToken: mockToken });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user.email).toBe("newgoogleuser@gmail.com");
            expect(res.body.user.authProvider).toBe("google");
            expect(res.body.session.token).toBeDefined();

            const userInDb = findUserByEmail("newgoogleuser@gmail.com");
            expect(userInDb?.googleId).toBe("sub98765");
        });

        test("links Google ID to existing account when email matches", async () => {
            // First register standard local account
            await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "linktarget@gmail.com",
                    password: "LocalPassword123!",
                    name: "Local User",
                });

            // Sign in with Google with matching email
            const mockToken = "mock_google_sub555_linktarget@gmail.com";
            const res = await request(app)
                .post("/api/v1/auth/google")
                .send({ idToken: mockToken });

            expect(res.status).toBe(200);
            expect(res.body.user.email).toBe("linktarget@gmail.com");

            const userInDb = findUserByEmail("linktarget@gmail.com");
            expect(userInDb?.googleId).toBe("sub555");
        });

        test("rejects request missing idToken", async () => {
            const res = await request(app)
                .post("/api/v1/auth/google")
                .send({});

            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe("MISSING_TOKEN");
        });
    });

    describe("POST /api/v1/auth/logout & Session Expiry", () => {
        test("logout revokes session token; subsequent access is unauthorized", async () => {
            const regRes = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "logouttest@example.com",
                    password: "Password123!",
                });

            const token = regRes.body.session.token;

            // Verify access with token works
            const meBefore = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${token}`);
            expect(meBefore.status).toBe(200);

            // Log out
            const logoutRes = await request(app)
                .post("/api/v1/auth/logout")
                .set("Authorization", `Bearer ${token}`);
            expect(logoutRes.status).toBe(200);

            // Access with revoked token is rejected
            const meAfter = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${token}`);
            expect(meAfter.status).toBe(401);
            expect(meAfter.body.error.code).toBe("INVALID_SESSION");
        });

        test("expired session token is automatically rejected with 401", async () => {
            const regRes = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "expiredtest@example.com",
                    password: "Password123!",
                });

            const userId = regRes.body.user.id;
            const expiredToken = "op_sess_already_expired_token";

            // Insert expired session directly
            createSession({
                userId,
                token: expiredToken,
                expiresAt: new Date(Date.now() - 3600 * 1000).toISOString(), // 1 hour ago
            });

            const res = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${expiredToken}`);

            expect(res.status).toBe(401);
            expect(res.body.error.code).toBe("INVALID_SESSION");
        });
    });

    describe("GET /api/v1/auth/me and PATCH /api/v1/auth/settings", () => {
        test("retrieves and updates user profile and naming preferences", async () => {
            const regRes = await request(app)
                .post("/api/v1/auth/register")
                .send({
                    email: "profileuser@example.com",
                    password: "Password123!",
                    name: "Initial Name",
                });

            const token = regRes.body.session.token;

            // Check profile
            const profileRes = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${token}`);
            expect(profileRes.status).toBe(200);
            expect(profileRes.body.user.name).toBe("Initial Name");
            expect(profileRes.body.preferences).toEqual({});

            // Update settings
            const patchRes = await request(app)
                .patch("/api/v1/auth/settings")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    name: "Updated Name",
                    preferences: {
                        language: "usen",
                        dateFormat: "YYYY_MM_DD",
                        customAbbreviations: { invoice: "inv" },
                    },
                });

            expect(patchRes.status).toBe(200);
            expect(patchRes.body.user.name).toBe("Updated Name");
            expect(patchRes.body.preferences.language).toBe("usen");
            expect(patchRes.body.preferences.customAbbreviations).toEqual({ invoice: "inv" });

            // Fetch me again to verify persistence
            const verifyRes = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${token}`);
            expect(verifyRes.body.user.name).toBe("Updated Name");
            expect(verifyRes.body.preferences.language).toBe("usen");
        });
    });
});
