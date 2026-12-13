/**
 * @jest-environment jsdom
 */

import * as fs from "fs";
import * as path from "path";
import {
  deriveExtensionSyncStatus,
  getPendingExtensionRecords,
} from "../extension/src/sync/syncStatus";
import { HistorySyncService } from "../extension/src/sync/historySync";
import { ExtensionAuthService } from "../extension/src/auth/extensionAuth";
import { extensionStorage, ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { APP_CONFIG, getHistoryPageUrl } from "../extension/src/config/appConfig";
import { initPopup } from "../extension/src/popup/popup";
import { initOptions } from "../extension/src/options/options";

const POPUP_HTML = fs.readFileSync(
  path.resolve(__dirname, "../extension/src/popup/popup.html"),
  "utf-8"
);
const OPTIONS_HTML = fs.readFileSync(
  path.resolve(__dirname, "../extension/src/options/options.html"),
  "utf-8"
);

function extractBody(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return match ? match[1] : html;
}

describe("Extension Part 3 — Sync, Auth, Config & Hardening", () => {
  beforeEach(() => {
    (globalThis as any).__OPENPLATE_TEST__ = true;
    delete (globalThis as any).chrome;
    jest.restoreAllMocks();
  });

  test("Status mapping & wording matches website exactly across all 8 states", () => {
    const fakeSession = {
      token: "tok-123",
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      user: { id: "u1", email: "user@example.com", authProvider: "google" },
    };
    const localRecs = [
      {
        id: "rec-1",
        rawName: "a.pdf",
        standardizedName: "document_a_ENG_2026_11_25.pdf",
        domain: "example.com",
        timestamp: new Date().toISOString(),
        mode: "ask",
        isCanonical: true,
      },
    ];

    expect(
      deriveExtensionSyncStatus({
        session: null,
        localRecords: localRecs,
        cloudRecords: [],
        isSyncing: false,
      }).label
    ).toBe("Local only");

    const notSynced = deriveExtensionSyncStatus({
      session: fakeSession,
      localRecords: localRecs,
      cloudRecords: [],
      isSyncing: false,
      isOnline: true,
    });
    expect(notSynced.label).toBe("Signed in, not synced yet");
    expect(notSynced.label).not.toContain("Active");

    expect(
      deriveExtensionSyncStatus({
        session: fakeSession,
        localRecords: localRecs,
        cloudRecords: [],
        isSyncing: true,
        isOnline: true,
      }).label
    ).toBe("Syncing...");

    const synced = deriveExtensionSyncStatus({
      session: fakeSession,
      localRecords: localRecs,
      cloudRecords: [{ id: "rec-1", rawName: "a.pdf", standardizedName: "document_a_ENG_2026_11_25.pdf" }],
      isSyncing: false,
      lastSyncedAt: new Date().toISOString(),
      isOnline: true,
    });
    expect(synced.label.startsWith("Synced ")).toBe(true);

    expect(
      deriveExtensionSyncStatus({
        session: fakeSession,
        localRecords: localRecs,
        cloudRecords: [],
        isSyncing: false,
        lastSyncedAt: new Date().toISOString(),
        isOnline: true,
      }).label
    ).toBe("1 not synced yet");

    expect(
      deriveExtensionSyncStatus({
        session: fakeSession,
        localRecords: localRecs,
        cloudRecords: [],
        isSyncing: false,
        isOnline: false,
      }).label
    ).toBe("Offline");

    expect(
      deriveExtensionSyncStatus({
        session: fakeSession,
        localRecords: localRecs,
        cloudRecords: [],
        isSyncing: false,
        syncErrorStatus: 500,
        isOnline: true,
      }).label
    ).toBe("Sync failed, retry");

    expect(
      deriveExtensionSyncStatus({
        session: fakeSession,
        localRecords: localRecs,
        cloudRecords: [],
        isSyncing: false,
        syncErrorStatus: 401,
        isOnline: true,
      }).label
    ).toBe("Session expired, sign in again");
  });

  test("Syncing twice creates zero duplicate rows and skips already-confirmed records", async () => {
    await extensionStorage.saveSettings({
      syncEnabled: true,
      recentStandardizations: [
        {
          id: "rec-1",
          rawName: "invoice.pdf",
          standardizedName: "invoice_acme_ENG_2026_11_25.pdf",
          domain: "acme.com",
          timestamp: "2026-11-25T10:00:00.000Z",
          mode: "ask",
          isCanonical: true,
        },
      ],
    });
    await extensionStorage.setAuthSession({
      token: "tok-123",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
      user: { id: "u1", email: "user@example.com", authProvider: "google" },
    });

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        syncedAt: "2026-11-25T10:05:00.000Z",
        serverRecords: [
          {
            id: "rec-1",
            rawName: "invoice.pdf",
            standardizedName: "invoice_acme_ENG_2026_11_25.pdf",
            domain: "acme.com",
            mode: "ask",
            isCanonical: true,
            createdAt: "2026-11-25T10:00:00.000Z",
          },
        ],
      }),
    });
    (globalThis as any).fetch = fetchMock;

    const syncSvc = new HistorySyncService("https://api.example.com");

    // First sync uploads 1 record
    const first = await syncSvc.sync();
    expect(first.success).toBe(true);
    expect(first.syncedCount).toBe(1);

    // Second sync skips already-confirmed record -> 0 uploaded, still 1 local row
    const second = await syncSvc.sync();
    expect(second.success).toBe(true);
    expect(second.syncedCount).toBe(0);

    const history = await extensionStorage.getHistory();
    expect(history.length).toBe(1);
    expect(
      getPendingExtensionRecords(history, syncSvc.getConfirmedCloudRecords()).length
    ).toBe(0);
  });

  test("Sign Out clears extension session and never calls any DELETE endpoint", async () => {
    await extensionStorage.setAuthSession({
      token: "tok-xyz",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
      user: { id: "u1", email: "user@example.com", authProvider: "google" },
    });

    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    (globalThis as any).fetch = fetchMock;

    const authSvc = new ExtensionAuthService("https://api.example.com");
    const res = await authSvc.signOut();

    expect(res.success).toBe(true);
    expect(await extensionStorage.getAuthSession()).toBeNull();
    for (const call of fetchMock.mock.calls) {
      const [url, init] = call;
      expect(String(init?.method || "GET").toUpperCase()).not.toBe("DELETE");
      expect(String(url)).not.toContain("/account");
      expect(String(url)).not.toContain("/history");
    }
  });

  test("History link uses configured base URL and Options/Popup have no hard-coded localhost:5173 or default-language control", async () => {
    expect(OPTIONS_HTML).not.toContain("localhost:5173");
    expect(POPUP_HTML).not.toContain("localhost:5173");

    const prevUrl = APP_CONFIG.webBaseUrl;
    APP_CONFIG.webBaseUrl = "https://openplate.example.org";

    const tabsCreateMock = jest.fn();
    (globalThis as any).chrome = {
      tabs: { create: tabsCreateMock },
    };

    document.body.innerHTML = extractBody(POPUP_HTML);
    const controller = await initPopup();
    (document.getElementById("btnFooterHistory") as HTMLButtonElement).click();

    expect(tabsCreateMock).toHaveBeenCalledWith({
      url: getHistoryPageUrl(),
    });
    expect(getHistoryPageUrl()).toBe("https://openplate.example.org/?view=history");
    controller.destroy();

    document.body.innerHTML = extractBody(OPTIONS_HTML);
    await initOptions();
    expect(document.getElementById("prefLanguage")).toBeNull();
    expect((document.getElementById("linkWebSignIn") as HTMLAnchorElement).href).toContain(
      "https://openplate.example.org"
    );

    APP_CONFIG.webBaseUrl = prevUrl;
  });

  test("Global try/catch in onDeterminingFilename guarantees suggest() is called once even on storage throw", async () => {
    let listener: any = null;
    (globalThis as any).chrome = {
      downloads: {
        onDeterminingFilename: {
          addListener: (cb: any) => {
            listener = cb;
          },
        },
      },
      runtime: {
        onMessage: { addListener: jest.fn() },
      },
    };

    jest.isolateModules(() => {
      const { ExtensionStorageService: IsolatedStorage } = require("../extension/src/storage/extensionStorage");
      jest
        .spyOn(IsolatedStorage.prototype, "getSettings")
        .mockRejectedValueOnce(new Error("Storage crashed"));
      require("../extension/src/background/service-worker");
    });

    const suggest = jest.fn();
    listener({ id: 999, filename: "fallback_doc.pdf", url: "https://example.com/fallback_doc.pdf" }, suggest);

    await new Promise((r) => setTimeout(r, 25));
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "fallback_doc.pdf",
      conflictAction: "uniquify",
    });
  });
});
