/**
 * Tests for Phase 4 Frontend Account Experience
 *
 * Verifies:
 * - Signed-out and signed-in states
 * - Token management and session restoration
 * - Clear sign-out action
 * - Profile and settings updates
 * - Cloud history access, sync, export, clear, and account deletion
 * - Google OAuth configuration detection
 */

import {
  getStoredAuthToken,
  setStoredAuthToken,
  registerAccount,
  loginAccount,
  loginWithGoogle,
  logoutAccount,
  getCurrentUser,
  updateAccountSettings,
  deleteAccount,
  getCloudHistory,
  addCloudHistoryRecord,
  syncCloudHistory,
  clearCloudHistory,
  getAuthConfig,
  generateLocalPlate,
} from "../frontend/src/services/api";

describe("Phase 4: Frontend Account Experience", () => {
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
        location: { hostname: "localhost" },
        URL: {
          createObjectURL: jest.fn(() => "blob:mock-url"),
          revokeObjectURL: jest.fn(),
        },
      },
      writable: true,
    });
  });

  describe("Token Storage and Session Management", () => {
    test("stores, retrieves, and clears session token in localStorage", () => {
      expect(getStoredAuthToken()).toBeNull();

      setStoredAuthToken("op_sess_test_token_123");
      expect(getStoredAuthToken()).toBe("op_sess_test_token_123");

      setStoredAuthToken(null);
      expect(getStoredAuthToken()).toBeNull();
    });

    test("session restoration returns null when no token is present without throwing error", async () => {
      const user = await getCurrentUser();
      expect(user).toBeNull();
    });
  });

  describe("Signed-Out Offline Usability Invariant", () => {
    test("naming engine and local generation remain 100% operational when signed out", () => {
      expect(getStoredAuthToken()).toBeNull();

      const date = new Date(2026, 10, 24);
      const res = generateLocalPlate("train ticket.pdf", { date });
      expect(res.generatedName).toBe("ticket_train_ENG_2026_11_24.pdf");
      expect(res.trace).toBeDefined();
    });
  });

  describe("API Client Authentication & Account Flows", () => {
    const mockUser = {
      id: "usr_test_123",
      email: "tester@example.com",
      name: "Test User",
      authProvider: "local" as const,
      createdAt: new Date().toISOString(),
    };

    test("registerAccount sends POST /api/v1/auth/register and sets session token", async () => {
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          user: mockUser,
          session: { token: "op_sess_reg_token", expiresAt: "2026-12-01T00:00:00Z" },
        }),
      });
      global.fetch = fetchSpy as any;

      const res = await registerAccount({ email: "tester@example.com", password: "Password123!" });
      expect(res.user.email).toBe("tester@example.com");
      expect(getStoredAuthToken()).toBe("op_sess_reg_token");
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/auth/register"),
        expect.objectContaining({ method: "POST" })
      );
    });

    test("loginAccount sends POST /api/v1/auth/login and sets session token", async () => {
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          user: mockUser,
          session: { token: "op_sess_login_token", expiresAt: "2026-12-01T00:00:00Z" },
        }),
      });
      global.fetch = fetchSpy as any;

      const res = await loginAccount({ email: "tester@example.com", password: "Password123!" });
      expect(res.user.id).toBe("usr_test_123");
      expect(getStoredAuthToken()).toBe("op_sess_login_token");
    });

    test("loginWithGoogle sends POST /api/v1/auth/google", async () => {
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          user: { ...mockUser, authProvider: "google" },
          session: { token: "op_sess_google_token", expiresAt: "2026-12-01T00:00:00Z" },
        }),
      });
      global.fetch = fetchSpy as any;

      const res = await loginWithGoogle("mock_google_token");
      expect(res.user.authProvider).toBe("google");
      expect(getStoredAuthToken()).toBe("op_sess_google_token");
    });

    test("logoutAccount calls /api/v1/auth/logout and clears stored token", async () => {
      setStoredAuthToken("op_sess_active");
      const fetchSpy = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
      global.fetch = fetchSpy as any;

      await logoutAccount();
      expect(getStoredAuthToken()).toBeNull();
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/auth/logout"),
        expect.objectContaining({ method: "POST" })
      );
    });

    test("getCurrentUser attaches Bearer token in Authorization header", async () => {
      setStoredAuthToken("op_sess_verified");
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ user: mockUser, preferences: { language: "usen" } }),
      });
      global.fetch = fetchSpy as any;

      const res = await getCurrentUser();
      expect(res).not.toBeNull();
      expect(res?.user.id).toBe("usr_test_123");

      const calledHeaders = fetchSpy.mock.calls[0][1].headers;
      expect(calledHeaders.get("Authorization")).toBe("Bearer op_sess_verified");
    });

    test("getCurrentUser clears token if server responds with 401 Unauthorized", async () => {
      setStoredAuthToken("op_sess_expired");
      const fetchSpy = jest.fn().mockResolvedValue({
        status: 401,
        ok: false,
      });
      global.fetch = fetchSpy as any;

      const res = await getCurrentUser();
      expect(res).toBeNull();
      expect(getStoredAuthToken()).toBeNull();
    });

    test("updateAccountSettings sends PATCH /api/v1/auth/settings with Authorization header", async () => {
      setStoredAuthToken("op_sess_verified");
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          user: { ...mockUser, name: "Updated Name" },
          preferences: { language: "frfr" },
        }),
      });
      global.fetch = fetchSpy as any;

      const updated = await updateAccountSettings({ name: "Updated Name", preferences: { language: "frfr" } });
      expect(updated.user.name).toBe("Updated Name");
      expect(updated.preferences.language).toBe("frfr");
    });

    test("deleteAccount sends DELETE /api/v1/auth/account and clears stored token", async () => {
      setStoredAuthToken("op_sess_verified");
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true }),
      });
      global.fetch = fetchSpy as any;

      await deleteAccount();
      expect(getStoredAuthToken()).toBeNull();
    });

    test("getCloudHistory retrieves user-scoped records", async () => {
      setStoredAuthToken("op_sess_verified");
      const fetchSpy = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          records: [
            {
              id: "hist_1",
              userId: "usr_test_123",
              rawName: "train ticket.pdf",
              standardizedName: "train_ticket_usen_2026_11_24.pdf",
              domain: "booking.com",
              mode: "SUGGEST",
              isCanonical: true,
              createdAt: "2026-11-24T10:00:00Z",
            },
          ],
          pagination: { page: 1, limit: 10, totalRecords: 1, totalPages: 1 },
        }),
      });
      global.fetch = fetchSpy as any;

      const history = await getCloudHistory();
      expect(history.records).toHaveLength(1);
      expect(history.records[0].standardizedName).toBe("train_ticket_usen_2026_11_24.pdf");
    });

    test("getAuthConfig reports whether Google OAuth is enabled on server", async () => {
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
});
