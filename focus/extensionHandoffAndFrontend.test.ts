/**
 * @jest-environment jsdom
 */
import * as fs from "fs";
import * as path from "path";
import { extensionStorage } from "../extension/src/storage/extensionStorage";
import { extensionAuth } from "../extension/src/auth/extensionAuth";
import {
  isExtensionConnectAvailable,
  sendExtensionTokenHandoff,
  sendBestEffortExtensionDisconnect,
  ExtensionConnectionState,
} from "../frontend/src/services/extensionHandoff";

describe("B7: Extension Sign-In Handoff & Website Connect Control", () => {
  let externalMsgListener: any = null;
  let mockLocal: Record<string, any> = {};
  let mockSync: Record<string, any> = {};

  beforeEach(() => {
    externalMsgListener = null;
    mockLocal = {};
    mockSync = {};

    (global as any).chrome = {
      downloads: {
        onDeterminingFilename: { addListener: jest.fn() },
      },
      runtime: {
        onMessage: { addListener: jest.fn() },
        onConnect: { addListener: jest.fn() },
        onMessageExternal: {
          addListener: (fn: any) => {
            externalMsgListener = fn;
          },
        },
        onInstalled: { addListener: jest.fn() },
        onStartup: { addListener: jest.fn() },
      },
      action: {
        setBadgeText: jest.fn().mockResolvedValue(undefined),
        setBadgeBackgroundColor: jest.fn().mockResolvedValue(undefined),
      },
      storage: {
        local: {
          get: jest.fn((keys) => {
            if (!keys) return Promise.resolve(mockLocal);
            const res: any = {};
            (Array.isArray(keys) ? keys : [keys]).forEach((k) => (res[k] = mockLocal[k]));
            return Promise.resolve(res);
          }),
          set: jest.fn((obj) => {
            Object.assign(mockLocal, obj);
            return Promise.resolve();
          }),
          remove: jest.fn((keys) => {
            (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete mockLocal[k]);
            return Promise.resolve();
          }),
        },
        sync: {
          get: jest.fn((keys) => {
            if (!keys) return Promise.resolve(mockSync);
            const res: any = {};
            (Array.isArray(keys) ? keys : [keys]).forEach((k) => (res[k] = mockSync[k]));
            return Promise.resolve(res);
          }),
          set: jest.fn((obj) => {
            Object.assign(mockSync, obj);
            return Promise.resolve();
          }),
        },
        session: {
          get: jest.fn().mockResolvedValue({}),
          set: jest.fn().mockResolvedValue(undefined),
          remove: jest.fn().mockResolvedValue(undefined),
        },
      },
    };
  });

  afterEach(() => {
    delete process.env.VITE_EXTENSION_ID;
    jest.restoreAllMocks();
  });

  function loadWorker() {
    jest.isolateModules(() => {
      require("../extension/src/background/service-worker");
    });
  }

  test("1. Accepts openplate-token-handoff from allowed origin after verifying session", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: { id: "u1", email: "user@example.com", name: "User" },
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }),
    });
    (global as any).fetch = fetchMock;

    loadWorker();
    expect(externalMsgListener).toBeTruthy();

    const sendResponse = jest.fn();
    externalMsgListener(
      { type: "openplate-token-handoff", token: "tok_secret_123" },
      { origin: "http://localhost:5173" },
      sendResponse
    );

    await new Promise((r) => setTimeout(r, 40));

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/auth/extension/session",
      expect.objectContaining({
        method: "GET",
        headers: { Authorization: "Bearer tok_secret_123" },
      })
    );
    expect(sendResponse).toHaveBeenCalledWith({ ok: true });
  });

  test("2. Rejects handoff from disallowed origin and stores nothing", async () => {
    const fetchMock = jest.fn();
    (global as any).fetch = fetchMock;

    loadWorker();
    const sendResponse = jest.fn();
    externalMsgListener(
      { type: "openplate-token-handoff", token: "tok_evil" },
      { origin: "https://evil.example.com" },
      sendResponse
    );

    await new Promise((r) => setTimeout(r, 25));
    expect(sendResponse).toHaveBeenCalledWith({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("3. Rejects malformed messages and missing token", async () => {
    const fetchMock = jest.fn();
    (global as any).fetch = fetchMock;

    loadWorker();
    const res1 = jest.fn();
    externalMsgListener({ type: "openplate-token-handoff", token: "" }, { origin: "http://localhost:5173" }, res1);

    const res2 = jest.fn();
    externalMsgListener({ type: "unknown-type" }, { origin: "http://localhost:5173" }, res2);

    await new Promise((r) => setTimeout(r, 25));
    expect(res1).toHaveBeenCalledWith({ ok: false });
    expect(res2).toHaveBeenCalledWith({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("4. openplate-disconnect clears state and never calls a DELETE endpoint", async () => {
    const fetchMock = jest.fn();
    (global as any).fetch = fetchMock;

    loadWorker();
    const sendResponse = jest.fn();
    externalMsgListener({ type: "openplate-disconnect" }, { origin: "http://localhost:5173" }, sendResponse);

    await new Promise((r) => setTimeout(r, 25));
    expect(sendResponse).toHaveBeenCalledWith({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("5. extensionAuth.signOut clears session without calling DELETE", async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    (global as any).fetch = fetchMock;

    await extensionStorage.setAuthSession({
      token: "tok_abc",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      user: { id: "u1", email: "user@example.com", authProvider: "email" },
    });

    await extensionAuth.signOut();
    const sessionAfter = await extensionStorage.getAuthSession();
    expect(sessionAfter).toBeNull();
    for (const call of fetchMock.mock.calls) {
      expect(call[1]?.method).not.toBe("DELETE");
    }
  });

  test("6. Website Connect control is hidden when VITE_EXTENSION_ID is unset and connects when configured", () => {
    delete process.env.VITE_EXTENSION_ID;
    (globalThis as any).chrome = {
      runtime: { sendMessage: jest.fn() },
    };
    expect(isExtensionConnectAvailable()).toBe(false);

    const modalSource = fs.readFileSync(
      path.resolve(__dirname, "../frontend/src/components/AccountDashboardModal.tsx"),
      "utf-8"
    );
    expect(modalSource).toContain("{canConnectExtension && (");

    // When configured, handoff transitions connecting -> connected only on { ok: true }
    process.env.VITE_EXTENSION_ID = "abcdefghijklmnopabcdefghijklmnop";
    const sendMessageMock = jest.fn((_id, _msg, cb) => cb({ ok: true }));
    (globalThis as any).chrome = { runtime: { sendMessage: sendMessageMock } };
    expect(isExtensionConnectAvailable()).toBe(true);

    const states: ExtensionConnectionState[] = [];
    sendExtensionTokenHandoff("tok_123", (s) => states.push(s));
    expect(states).toEqual(["connecting", "connected"]);

    sendBestEffortExtensionDisconnect();
    expect(sendMessageMock).toHaveBeenCalledWith(
      "abcdefghijklmnopabcdefghijklmnop",
      { type: "openplate-disconnect" },
      expect.any(Function)
    );
  });
});
