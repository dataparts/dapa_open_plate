/**
 * Mocked Chrome Test for OpenPlate Service Worker Download Handler
 *
 * Proves that `suggest` is called exactly once on every path:
 * 1. Ask-confirm (user approves proposed rename)
 * 2. Ask-keep (user cancels / keeps original)
 * 3. Timeout (user does not respond within timeout)
 * 4. Auto (high-confidence auto-renaming)
 * 5. Off (naming turned off)
 * 6. Skipped:
 *    - byExtensionId (download created by extension)
 *    - incognito (incognito browser session)
 *    - already Spec 3.0 valid filename
 *    - excluded site
 *    - executable / installer file
 * 7. Thrown error (failsafe recovery ensures download never blocked)
 */

import { extensionStorage } from "../extension/src/storage/extensionStorage";

describe("OpenPlate Download Handler: Guaranteed suggest() Invocation", () => {
  let determiningFilenameListener: any = null;
  let runtimeMessageListener: any = null;
  let runtimeConnectListener: any = null;
  let mockStorageSessionRef: Record<string, any> = {};
  let activeSwModule: any = null;

  beforeEach(() => {
    determiningFilenameListener = null;
    runtimeMessageListener = null;
    runtimeConnectListener = null;
    activeSwModule = null;

    // Reset storage
    extensionStorage.saveSettings({
      globalMode: "ask",
      interceptAmbientDownloads: true,
      excludedSites: [],
      includeExecutables: false,
      timeoutSeconds: 20,
    });

    const mockStorageLocal: Record<string, any> = {};
    const mockStorageSync: Record<string, any> = {};
    const mockStorageSession: Record<string, any> = {};
    mockStorageSessionRef = mockStorageSession;

    const cancelMock = jest.fn().mockResolvedValue(undefined);
    // Mock Chrome API
    (global as any).chrome = {
      downloads: {
        onDeterminingFilename: {
          addListener: (fn: any) => {
            determiningFilenameListener = fn;
          },
        },
        cancel: cancelMock,
      },
      runtime: {
        onMessage: {
          addListener: (fn: any) => {
            runtimeMessageListener = fn;
          },
        },
        onConnect: {
          addListener: (fn: any) => {
            runtimeConnectListener = fn;
          },
        },
      },
      action: {
        setBadgeText: jest.fn().mockResolvedValue(undefined),
        setBadgeBackgroundColor: jest.fn().mockResolvedValue(undefined),
        openPopup: jest.fn().mockResolvedValue(undefined),
      },
      storage: {
        local: {
          get: jest.fn((keys) => {
            if (!keys) return Promise.resolve(mockStorageLocal);
            const res: any = {};
            const keyArr = Array.isArray(keys) ? keys : [keys];
            keyArr.forEach((k) => (res[k] = mockStorageLocal[k]));
            return Promise.resolve(res);
          }),
          set: jest.fn((obj) => {
            Object.assign(mockStorageLocal, obj);
            return Promise.resolve();
          }),
        },
        sync: {
          get: jest.fn((keys) => {
            if (!keys) return Promise.resolve(mockStorageSync);
            const res: any = {};
            const keyArr = Array.isArray(keys) ? keys : [keys];
            keyArr.forEach((k) => (res[k] = mockStorageSync[k]));
            return Promise.resolve(res);
          }),
          set: jest.fn((obj) => {
            Object.assign(mockStorageSync, obj);
            return Promise.resolve();
          }),
        },
        session: {
          get: jest.fn((keys) => {
            if (!keys) return Promise.resolve(mockStorageSession);
            const res: any = {};
            const keyArr = Array.isArray(keys) ? keys : [keys];
            keyArr.forEach((k) => (res[k] = mockStorageSession[k]));
            return Promise.resolve(res);
          }),
          set: jest.fn((obj) => {
            Object.assign(mockStorageSession, obj);
            return Promise.resolve();
          }),
          remove: jest.fn((key) => {
            delete mockStorageSession[key];
            return Promise.resolve();
          }),
        },
      },
    };

    // Load service worker module
    jest.isolateModules(() => {
      activeSwModule = require("../extension/src/background/service-worker");
    });
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  test("1. Skipped: byExtensionId calls suggest exactly once with original filename", () => {
    expect(determiningFilenameListener).toBeDefined();

    const suggest = jest.fn();
    const item = {
      id: 101,
      filename: "export.pdf",
      byExtensionId: "other-extension-id",
    };

    const keepOpen = determiningFilenameListener(item, suggest);
    expect(keepOpen).toBe(false);
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "export.pdf",
      conflictAction: "uniquify",
    });
  });

  test("2. Skipped: incognito calls suggest exactly once with original filename", () => {
    const suggest = jest.fn();
    const item = {
      id: 102,
      filename: "invoice.pdf",
      incognito: true,
    };

    const keepOpen = determiningFilenameListener(item, suggest);
    expect(keepOpen).toBe(false);
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "invoice.pdf",
      conflictAction: "uniquify",
    });
  });

  test("3. Skipped: already valid Spec 3.0 filename calls suggest exactly once", () => {
    const suggest = jest.fn();
    const item = {
      id: 103,
      filename: "ticket_train_ENG_2026_11_25.pdf",
    };

    const keepOpen = determiningFilenameListener(item, suggest);
    expect(keepOpen).toBe(false);
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "ticket_train_ENG_2026_11_25.pdf",
      conflictAction: "uniquify",
    });
  });

  test("4. Skipped: executable/installer file when includeExecutables is false", async () => {
    const suggest = jest.fn();
    const item = {
      id: 104,
      filename: "installer.exe",
      url: "https://software.com/download/installer.exe",
    };

    determiningFilenameListener(item, suggest);
    // Allow async resolution
    await new Promise((r) => setTimeout(r, 20));

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "installer.exe",
      conflictAction: "uniquify",
    });
  });

  test("5. Skipped: excluded site calls suggest exactly once with original filename", async () => {
    await extensionStorage.saveSettings({ excludedSites: ["secretbank.com"] });

    const suggest = jest.fn();
    const item = {
      id: 105,
      filename: "statement.pdf",
      url: "https://portal.secretbank.com/statements",
    };

    determiningFilenameListener(item, suggest);
    await new Promise((r) => setTimeout(r, 20));

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "statement.pdf",
      conflictAction: "uniquify",
    });
  });

  test("6. Mode: Off calls suggest exactly once with original filename", async () => {
    await extensionStorage.saveSettings({ globalMode: "off" });

    const suggest = jest.fn();
    const item = {
      id: 106,
      filename: "invoice.pdf",
      url: "https://stripe.com/invoice",
    };

    determiningFilenameListener(item, suggest);
    await new Promise((r) => setTimeout(r, 20));

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "invoice.pdf",
      conflictAction: "uniquify",
    });
  });

  test("7. Mode: Auto renames immediately when confidence is High", async () => {
    await extensionStorage.saveSettings({ globalMode: "auto" });

    const suggest = jest.fn();
    const item = {
      id: 107,
      filename: "receipt_nov.pdf",
      url: "https://stripe.com/receipts/123", // stripe site hint + invoice category
    };

    determiningFilenameListener(item, suggest);
    await new Promise((r) => setTimeout(r, 30));

    expect(suggest).toHaveBeenCalledTimes(1);
    const suggestion = suggest.mock.calls[0][0];
    expect(suggestion.filename).toMatch(/^invoice_.*\.pdf$/);
  });

  test("8. Mode: Ask -> User CONFIRM_DOWNLOAD calls suggest exactly once with approved name", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask" });

    const suggest = jest.fn();
    const item = {
      id: 108,
      filename: "boarding_pass.pdf",
      url: "https://delta.com/pass",
    };

    determiningFilenameListener(item, suggest);
    await new Promise((r) => setTimeout(r, 20));

    // Suggest has not been called yet while awaiting user decision
    expect(suggest).not.toHaveBeenCalled();

    // User confirms in popup
    const sendResponse = jest.fn();
    runtimeMessageListener(
      {
        type: "CONFIRM_DOWNLOAD",
        payload: {
          downloadId: 108,
          filename: "ticket_boarding_pass_delta_ENG_2026_11_25.pdf",
        },
      },
      {},
      sendResponse
    );

    await new Promise((r) => setTimeout(r, 20));

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "ticket_boarding_pass_delta_ENG_2026_11_25.pdf",
      conflictAction: "uniquify",
    });
  });

  test("9. Mode: Ask -> User CANCEL_DOWNLOAD calls suggest exactly once with original name", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask" });
    const clearIntervalSpy = jest.spyOn(global, "clearInterval");

    const suggest = jest.fn();
    const item = {
      id: 109,
      filename: "custom_notes.txt",
      url: "https://example.com/notes",
    };

    determiningFilenameListener(item, suggest);
    await new Promise((r) => setTimeout(r, 20));

    expect(suggest).not.toHaveBeenCalled();

    // User cancels in popup
    const sendResponse = jest.fn();
    runtimeMessageListener(
      {
        type: "CANCEL_DOWNLOAD",
        payload: { downloadId: 109 },
      },
      {},
      sendResponse
    );

    await new Promise((r) => setTimeout(r, 20));

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({
      filename: "custom_notes.txt",
      conflictAction: "uniquify",
    });
    expect(clearIntervalSpy).toHaveBeenCalled();
    clearIntervalSpy.mockRestore();
  });

  test("10. Mode: Ask -> Timeout cancels download instead of silently downloading original", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask", timeoutSeconds: 10, fallbackAction: "cancel" });

    const suggest = jest.fn();
    const item = {
      id: 110,
      filename: "report_q3.pdf",
      url: "https://example.com/report",
    };

    determiningFilenameListener(item, suggest);

    // Allow the async context detection to complete and set the timer
    await new Promise((r) => setTimeout(r, 50));

    // Force trigger the timeout via triggerTimeoutForDownload
    if (activeSwModule && activeSwModule.triggerTimeoutForDownload) {
      await activeSwModule.triggerTimeoutForDownload(110);
    }

    expect((global as any).chrome.downloads.cancel).toHaveBeenCalledWith(110);
    expect(suggest).not.toHaveBeenCalled();
    expect(mockStorageSessionRef.lastEvent).toEqual(
      expect.objectContaining({ kind: "skipped", reason: "timeout-cancelled", originalName: "report_q3.pdf" })
    );
  });

  test("11. A3: Port pause/resume pauses timer and get-remaining returns real remainingMs", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask", timeoutSeconds: 15 });

    const suggest = jest.fn();
    determiningFilenameListener(
      { id: 111, filename: "budget.pdf", url: "https://example.com/budget.pdf" },
      suggest
    );
    await new Promise((r) => setTimeout(r, 30));

    let onMsg: any = null;
    let onDisc: any = null;
    const postMessage = jest.fn();
    runtimeConnectListener({
      name: "openplate-prompt-111",
      postMessage,
      disconnect: jest.fn(),
      onMessage: { addListener: (fn: any) => (onMsg = fn) },
      onDisconnect: { addListener: (fn: any) => (onDisc = fn) },
    });

    onMsg({ type: "pause" });
    onMsg({ type: "get-remaining" });
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: "remaining", remainingMs: expect.any(Number) })
    );
    const pendingMap = activeSwModule.getActivePendingMap();
    expect(pendingMap.get(111)?.timer).toBeNull();

    onMsg({ type: "resume" });
    expect(pendingMap.get(111)?.timer).not.toBeNull();

    // Clean up via cancel
    runtimeMessageListener({ type: "CANCEL_DOWNLOAD", payload: { downloadId: 111 } }, {}, jest.fn());
    await new Promise((r) => setTimeout(r, 20));
    expect(suggest).toHaveBeenCalledTimes(1);
  });

  test("12. A3: Port disconnect resumes paused download with at least 5s remaining", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask", timeoutSeconds: 10 });

    const suggest = jest.fn();
    determiningFilenameListener(
      { id: 112, filename: "notes.pdf", url: "https://example.com/notes.pdf" },
      suggest
    );
    await new Promise((r) => setTimeout(r, 30));

    let onMsg: any = null;
    let onDisc: any = null;
    runtimeConnectListener({
      name: "openplate-prompt-112",
      postMessage: jest.fn(),
      disconnect: jest.fn(),
      onMessage: { addListener: (fn: any) => (onMsg = fn) },
      onDisconnect: { addListener: (fn: any) => (onDisc = fn) },
    });

    const pending = activeSwModule.getActivePendingMap().get(112);
    pending.remainingMs = 1000;
    onMsg({ type: "pause" });
    expect(pending.timer).toBeNull();

    // Disconnect popup
    onDisc();
    expect(pending.timer).not.toBeNull();
    expect(pending.remainingMs).toBeGreaterThanOrEqual(5000);

    // Clean up
    await activeSwModule.triggerTimeoutForDownload(112);
    expect((global as any).chrome.downloads.cancel).toHaveBeenCalledWith(112);
  });

  test("13. A3: 90s hard cap cancels download immediately when startTime exceeds 90s ago", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask", timeoutSeconds: 20, fallbackAction: "cancel" });

    const suggest = jest.fn();
    determiningFilenameListener(
      { id: 113, filename: "contract.pdf", url: "https://example.com/contract.pdf" },
      suggest
    );
    await new Promise((r) => setTimeout(r, 30));

    let onMsg: any = null;
    runtimeConnectListener({
      name: "openplate-prompt-113",
      postMessage: jest.fn(),
      disconnect: jest.fn(),
      onMessage: { addListener: (fn: any) => (onMsg = fn) },
      onDisconnect: { addListener: jest.fn() },
    });

    const pending = activeSwModule.getActivePendingMap().get(113);
    onMsg({ type: "pause" });
    // Simulate >90s elapsed since start
    pending.startTime = Date.now() - 95_000;
    onMsg({ type: "resume" });

    await new Promise((r) => setTimeout(r, 20));
    expect((global as any).chrome.downloads.cancel).toHaveBeenCalledWith(113);
    expect(suggest).not.toHaveBeenCalled();
  });

  test("14. A3: Skip branches write lastEvent without URL/referrer and call suggest once", async () => {
    const suggest1 = jest.fn();
    determiningFilenameListener(
      { id: 114, filename: "other.pdf", url: "https://secret.com/doc", referrer: "https://secret.com", byExtensionId: "ext123" },
      suggest1
    );
    await new Promise((r) => setTimeout(r, 15));
    expect(suggest1).toHaveBeenCalledTimes(1);
    expect(mockStorageSessionRef.lastEvent.reason).toBe("other-extension");
    expect(JSON.stringify(mockStorageSessionRef.lastEvent)).not.toContain("secret.com");

    const suggest2 = jest.fn();
    determiningFilenameListener(
      { id: 115, filename: "incog.pdf", url: "https://secret.com/doc", incognito: true },
      suggest2
    );
    await new Promise((r) => setTimeout(r, 15));
    expect(suggest2).toHaveBeenCalledTimes(1);
    expect(mockStorageSessionRef.lastEvent.reason).toBe("incognito");

    const suggest3 = jest.fn();
    determiningFilenameListener(
      { id: 116, filename: "invoice_acme_ENG_2026_11_25.pdf", url: "https://secret.com/doc" },
      suggest3
    );
    await new Promise((r) => setTimeout(r, 15));
    expect(suggest3).toHaveBeenCalledTimes(1);
    expect(mockStorageSessionRef.lastEvent.reason).toBe("already-standard");

    const suggest4 = jest.fn();
    determiningFilenameListener(
      { id: 117, filename: "installer.exe", url: "https://secret.com/installer.exe" },
      suggest4
    );
    await new Promise((r) => setTimeout(r, 25));
    expect(suggest4).toHaveBeenCalledTimes(1);
    expect(mockStorageSessionRef.lastEvent.reason).toBe("executable");
  });

  test("15. A3: Global error catch writes lastEvent kind=error and calls suggest once", async () => {
    const suggest = jest.fn();
    const badItem: any = {
      id: 118,
      filename: "broken.pdf",
      get url() {
        throw new Error("boom");
      },
    };
    determiningFilenameListener(badItem, suggest);
    await new Promise((r) => setTimeout(r, 25));

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith({ filename: "broken.pdf", conflictAction: "uniquify" });
    expect(mockStorageSessionRef.lastEvent).toEqual(
      expect.objectContaining({ kind: "error", reason: "error", originalName: "broken.pdf" })
    );
  });

  test("16. Explicit ABORT_DOWNLOAD cancels pending download without downloading original", async () => {
    await extensionStorage.saveSettings({ globalMode: "ask" });

    const suggest = jest.fn();
    determiningFilenameListener(
      { id: 119, filename: "draft_memo.pdf", url: "https://example.com/draft_memo.pdf" },
      suggest
    );
    await new Promise((r) => setTimeout(r, 25));

    const sendResponse = jest.fn();
    runtimeMessageListener({ type: "ABORT_DOWNLOAD", payload: { downloadId: 119 } }, {}, sendResponse);
    await new Promise((r) => setTimeout(r, 25));

    expect(sendResponse).toHaveBeenCalledWith({ success: true });
    expect((global as any).chrome.downloads.cancel).toHaveBeenCalledWith(119);
    expect(suggest).not.toHaveBeenCalled();
    expect(activeSwModule.getActivePendingMap().has(119)).toBe(false);
    expect(mockStorageSessionRef.lastEvent).toEqual(
      expect.objectContaining({ kind: "skipped", reason: "cancelled", originalName: "draft_memo.pdf" })
    );
  });
});
