/**
 * Website-to-Extension Handoff Helper (B4)
 * Uses chrome.runtime.sendMessage when VITE_EXTENSION_ID is configured and Chrome APIs are present.
 */

export type ExtensionConnectionState = "not_connected" | "connecting" | "connected" | "failed";

export function getConfiguredExtensionId(): string {
  try {
    const metaEnv = new Function("return typeof import.meta !== 'undefined' ? import.meta.env : undefined")();
    if (metaEnv && metaEnv.VITE_EXTENSION_ID) {
      return String(metaEnv.VITE_EXTENSION_ID).trim();
    }
  } catch {
    // ignore
  }
  if (typeof process !== "undefined" && process.env?.VITE_EXTENSION_ID) {
    return String(process.env.VITE_EXTENSION_ID).trim();
  }
  return "";
}

export function getChromeSendMessage():
  | ((extId: string, msg: unknown, cb: (res?: any) => void) => void)
  | null {
  const g = globalThis as any;
  if (g?.chrome?.runtime?.sendMessage) {
    return g.chrome.runtime.sendMessage.bind(g.chrome.runtime);
  }
  return null;
}

export function isExtensionConnectAvailable(): boolean {
  return Boolean(getConfiguredExtensionId() && getChromeSendMessage());
}

export function sendExtensionTokenHandoff(
  token: string,
  onStateChange: (state: ExtensionConnectionState) => void
): void {
  const extensionId = getConfiguredExtensionId();
  const sendMsg = getChromeSendMessage();
  if (!extensionId || !sendMsg || !token) {
    onStateChange("failed");
    return;
  }
  onStateChange("connecting");
  try {
    sendMsg(extensionId, { type: "openplate-token-handoff", token }, (response?: { ok?: boolean }) => {
      const g = globalThis as any;
      if (g?.chrome?.runtime?.lastError || !response?.ok) {
        onStateChange("failed");
      } else {
        onStateChange("connected");
      }
    });
  } catch {
    onStateChange("failed");
  }
}

export function sendBestEffortExtensionDisconnect(): void {
  try {
    const extensionId = getConfiguredExtensionId();
    const sendMsg = getChromeSendMessage();
    if (extensionId && sendMsg) {
      sendMsg(extensionId, { type: "openplate-disconnect" }, () => {
        // Best-effort; ignore failures
      });
    }
  } catch {
    // ignore
  }
}
