/**
 * OpenPlate Extension - Chrome & WebExtensions Type Declarations
 * Minimal self-contained types for Manifest V3 without external dependencies.
 */

declare namespace chrome {
  export namespace runtime {
    export interface MessageSender {
      id?: string;
      url?: string;
      origin?: string;
      tab?: chrome.tabs.Tab;
    }

    export interface Port {
      name: string;
      postMessage(message: any): void;
      disconnect(): void;
      onMessage: {
        addListener(callback: (message: any, port: Port) => void): void;
      };
      onDisconnect: {
        addListener(callback: (port: Port) => void): void;
      };
    }

    export const onInstalled: {
      addListener(callback: (details: { reason: string }) => void): void;
    };

    export const onStartup: {
      addListener(callback: () => void): void;
    };

    export const onMessage: {
      addListener(
        callback: (
          message: any,
          sender: MessageSender,
          sendResponse: (response?: any) => void
        ) => boolean | void
      ): void;
    };

    export const onMessageExternal: {
      addListener(
        callback: (
          message: any,
          sender: MessageSender,
          sendResponse: (response?: any) => void
        ) => boolean | void
      ): void;
    };

    export const onConnect: {
      addListener(callback: (port: Port) => void): void;
    };

    export function sendMessage(message: any): Promise<any>;
    export function getURL(path: string): string;
    export function openOptionsPage(): Promise<void>;
    export function getManifest(): { version: string; [key: string]: any };
    export function connect(connectInfo?: { name?: string; includeTlsChannelId?: boolean }): Port;
  }

  export namespace tabs {
    export interface Tab {
      id?: number;
      url?: string;
      title?: string;
      active?: boolean;
    }

    export function query(queryInfo: { active?: boolean; currentWindow?: boolean }): Promise<Tab[]>;
    export function create(createProperties: { url: string; active?: boolean }): Promise<Tab>;
  }

  export namespace storage {
    export interface StorageArea {
      get(keys?: string | string[] | Record<string, any> | null): Promise<Record<string, any>>;
      set(items: Record<string, any>): Promise<void>;
      remove(keys: string | string[]): Promise<void>;
      clear(): Promise<void>;
    }

    export const local: StorageArea;
    export const sync: StorageArea;
    // session is available in Manifest V3 service workers; accessed via (chrome.storage as any).session
  }

  export namespace downloads {
    export type FilenameConflictAction = "uniquify" | "prompt";

    export interface DownloadItem {
      id: number;
      url: string;
      filename: string;
      mime?: string;
      referrer?: string;
      fileSize?: number;
      byExtensionId?: string;
    }

    export interface DownloadFilenameSuggestion {
      filename: string;
      conflictAction?: FilenameConflictAction;
    }

    export interface DownloadOptions {
      url: string;
      filename?: string;
      conflictAction?: FilenameConflictAction;
      saveAs?: boolean;
    }

    export const onDeterminingFilename: {
      addListener(
        callback: (
          downloadItem: DownloadItem,
          suggest: (suggestion: DownloadFilenameSuggestion) => void
        ) => boolean | void
      ): void;
    };

    export function download(options: DownloadOptions): Promise<number>;
    export function cancel(downloadId: number): Promise<void>;
  }

  export namespace permissions {
    export interface Permissions {
      origins?: string[];
      permissions?: string[];
    }
    export function contains(permissions: Permissions): Promise<boolean>;
    export function request(permissions: Permissions): Promise<boolean>;
  }

  export namespace action {
    export function setBadgeText(details: { text: string; tabId?: number }): Promise<void>;
    export function setBadgeBackgroundColor(details: { color: string | [number, number, number, number]; tabId?: number }): Promise<void>;
  }
}
