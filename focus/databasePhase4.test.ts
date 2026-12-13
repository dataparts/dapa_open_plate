/**
 * Phase 4, Task 4.2 — Database Entities, Migrations & Relations Test
 */

import {
    clearAuthAndHistory,
    clearPlates,
    createHistoryRecord,
    createSession,
    createUser,
    deleteExpiredSessions,
    deleteHistoryRecordById,
    deleteSessionByToken,
    findSessionByToken,
    findUserByEmail,
    findUserByGoogleId,
    findUserById,
    getHistoryRecordById,
    getHistoryRecordsByUserId,
    getPlate,
    getUserSettings,
    savePlate,
    saveUserSettings,
    updateUser,
} from "../src/db";
import { createPlate } from "../src/plateService";

describe("Phase 4, Task 4.2 — Database Infrastructure & Invariants", () => {
    beforeEach(() => {
        clearAuthAndHistory();
        clearPlates();
    });

    describe("Migration safety and existing table preservation", () => {
        test("existing plates table and operations continue to work without regression", () => {
            const rawName = "invoice_2026.pdf";
            const plate = createPlate(rawName);

            savePlate(plate, rawName);
            const retrieved = getPlate(plate.id);

            expect(retrieved).toBeDefined();
            expect(retrieved?.id).toBe(plate.id);
            expect(retrieved?.rawName).toBe(rawName);
            expect(retrieved?.generatedName).toBe(plate.generatedName);
            expect(retrieved?.createdAt).toBeDefined();
        });
    });

    describe("User entity operations", () => {
        test("creates local user with email, name, password hash", () => {
            const user = createUser({
                email: "User@Example.com", // should be normalized to lowercase
                passwordHash: "salt123:hash456",
                name: "Test User",
                authProvider: "local",
            });

            expect(user.id).toBeDefined();
            expect(user.email).toBe("user@example.com");
            expect(user.name).toBe("Test User");
            expect(user.passwordHash).toBe("salt123:hash456");
            expect(user.authProvider).toBe("local");
            expect(user.googleId).toBeNull();

            const found = findUserByEmail("user@example.com");
            expect(found?.id).toBe(user.id);
        });

        test("creates and finds user by Google ID", () => {
            const user = createUser({
                email: "googleuser@gmail.com",
                name: "Google User",
                authProvider: "google",
                googleId: "google-sub-12345",
            });

            expect(user.googleId).toBe("google-sub-12345");
            const byGoogle = findUserByGoogleId("google-sub-12345");
            expect(byGoogle?.id).toBe(user.id);
            expect(byGoogle?.authProvider).toBe("google");
        });

        test("updates user profile name", () => {
            const user = createUser({
                email: "update@example.com",
                name: "Old Name",
            });

            const updated = updateUser(user.id, { name: "New Name" });
            expect(updated?.name).toBe("New Name");

            const retrieved = findUserById(user.id);
            expect(retrieved?.name).toBe("New Name");
        });
    });

    describe("Session management and expiry", () => {
        test("creates and resolves session with joined user profile", () => {
            const user = createUser({
                email: "session@example.com",
                name: "Session User",
            });

            const session = createSession({
                userId: user.id,
                token: "op_sess_valid_token_12345",
                clientType: "web",
                expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
            });

            expect(session.userId).toBe(user.id);
            expect(session.clientType).toBe("web");

            const resolved = findSessionByToken("op_sess_valid_token_12345");
            expect(resolved).toBeDefined();
            expect(resolved?.userId).toBe(user.id);
            expect(resolved?.user.email).toBe("session@example.com");
            expect(resolved?.user.name).toBe("Session User");
        });

        test("deletes session by token on logout", () => {
            const user = createUser({ email: "logout@example.com" });
            createSession({
                userId: user.id,
                token: "logout_token_abc",
                expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
            });

            const deleted = deleteSessionByToken("logout_token_abc");
            expect(deleted).toBe(true);

            const found = findSessionByToken("logout_token_abc");
            expect(found).toBeUndefined();
        });

        test("purges expired sessions", () => {
            const user = createUser({ email: "purge@example.com" });
            // Expired 1 hour ago
            createSession({
                userId: user.id,
                token: "expired_token",
                expiresAt: new Date(Date.now() - 3600 * 1000).toISOString(),
            });
            // Still active
            createSession({
                userId: user.id,
                token: "active_token",
                expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
            });

            const purged = deleteExpiredSessions();
            expect(purged).toBe(1);

            expect(findSessionByToken("expired_token")).toBeUndefined();
            expect(findSessionByToken("active_token")).toBeDefined();
        });
    });

    describe("History records, search, and isolation", () => {
        test("stores and paginates history records scoped to user", () => {
            const userA = createUser({ email: "usera@example.com" });
            const userB = createUser({ email: "userb@example.com" });

            // Create 3 records for User A
            createHistoryRecord({
                userId: userA.id,
                rawName: "tax_statement_2026.pdf",
                standardizedName: "tax_sttm_doc_usen_2026_01_01.pdf",
                domain: "irs.gov",
                mode: "suggest",
                isCanonical: true,
            });
            createHistoryRecord({
                userId: userA.id,
                rawName: "medical_report.pdf",
                standardizedName: "medc_rprt_usen_2026_02_01.pdf",
                domain: "hospital.org",
                mode: "auto",
                isCanonical: true,
            });
            createHistoryRecord({
                userId: userA.id,
                rawName: "flight_ticket.pdf",
                standardizedName: "flgt_tckt_usen_2026_03_01.pdf",
                domain: "airline.com",
                mode: "suggest",
                isCanonical: false,
            });

            // Create 1 record for User B
            const recordB = createHistoryRecord({
                userId: userB.id,
                rawName: "private_budget.xlsx",
                standardizedName: "bdgt_priv_usen_2026_01_01.xlsx",
                domain: "bank.com",
            });

            // User A retrieves history with limit 2
            const resultPage1 = getHistoryRecordsByUserId(userA.id, { page: 1, limit: 2 });
            expect(resultPage1.totalRecords).toBe(3);
            expect(resultPage1.totalPages).toBe(2);
            expect(resultPage1.records.length).toBe(2);

            // User A search filter
            const searchResult = getHistoryRecordsByUserId(userA.id, { search: "medical" });
            expect(searchResult.totalRecords).toBe(1);
            expect(searchResult.records[0].rawName).toBe("medical_report.pdf");

            // User A cannot retrieve User B's record
            expect(getHistoryRecordById(recordB.id, userA.id)).toBeUndefined();
            // User B can retrieve User B's record
            expect(getHistoryRecordById(recordB.id, userB.id)).toBeDefined();

            // User A cannot delete User B's record
            const deletedByA = deleteHistoryRecordById(recordB.id, userA.id);
            expect(deletedByA).toBe(false);

            // User B deletes own record
            const deletedByB = deleteHistoryRecordById(recordB.id, userB.id);
            expect(deletedByB).toBe(true);
            expect(getHistoryRecordById(recordB.id, userB.id)).toBeUndefined();
        });
    });

    describe("User settings storage", () => {
        test("persists and updates JSON preferences", () => {
            const user = createUser({ email: "prefs@example.com" });
            expect(getUserSettings(user.id)).toBeUndefined();

            const initialPrefs = {
                language: "usen",
                dateFormat: "YYYY_MM_DD",
                customAbbreviations: { invoice: "inv" },
            };
            saveUserSettings(user.id, initialPrefs);

            const retrieved = getUserSettings(user.id);
            expect(retrieved).toEqual(initialPrefs);

            // Update
            const updatedPrefs = { ...initialPrefs, language: "frfr" };
            saveUserSettings(user.id, updatedPrefs);
            expect(getUserSettings(user.id)?.language).toBe("frfr");
        });
    });
});
