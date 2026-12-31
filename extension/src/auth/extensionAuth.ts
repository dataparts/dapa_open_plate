/**
 * OpenPlate Extension Authentication Client (Task 4.4)
 *
 * Provides safe token management and secure sign-in / sign-out flows:
 * - Session tokens are stored exclusively in chrome.storage.local (never in sync or committed source).
 * - Automatic client-side session expiry verification before sending authenticated requests.
 * - Zero permanent secrets embedded in extension code or manifest.
 * - Guarantees that offline / signed-out naming remains 100% functional without accounts.
 */

import { getApiBaseUrl } from "../config/appConfig";
import { extensionStorage } from "../storage/extensionStorage";
import { ExtensionAuthSession } from "../storage/types";
import { historySync } from "../sync/historySync";

export const DEFAULT_API_BASE = getApiBaseUrl();

export class ExtensionAuthService {
  private apiBaseUrl: string;

  constructor(apiBaseUrl = getApiBaseUrl()) {
    this.apiBaseUrl = apiBaseUrl;
  }

  public setApiBaseUrl(url: string): void {
    this.apiBaseUrl = url.replace(/\/+$/, "");
  }

  public getApiBaseUrl(): string {
    return this.apiBaseUrl;
  }

  /**
   * Retrieves active stored session if valid; automatically cleans up if expired.
   */
  public async getSession(): Promise<ExtensionAuthSession | null> {
    return extensionStorage.getAuthSession();
  }

  /**
   * Checks whether the extension user is currently signed in with an active, non-expired session.
   */
  public async isAuthenticated(): Promise<boolean> {
    const session = await this.getSession();
    return session !== null;
  }

  /**
   * Sign in to OpenPlate account from the extension.
   * Never stores passwords or permanent credentials; only holds the temporary session token.
   */
  public async signIn(credentials: {
    email?: string;
    password?: string;
    idToken?: string;
  }): Promise<{ success: boolean; session?: ExtensionAuthSession; error?: string }> {
    try {
      const url = `${this.apiBaseUrl}/api/v1/auth/extension/login`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });

      const data = await response.json() as any;

      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data?.error?.message || "Sign-in failed. Please verify credentials.",
        };
      }

      const session: ExtensionAuthSession = {
        token: data.session.token,
        expiresAt: data.session.expiresAt,
        user: data.user,
      };

      await extensionStorage.setAuthSession(session);

      return {
        success: true,
        session,
      };
    } catch (err: any) {
      return {
        success: false,
        error: `Network error connecting to OpenPlate server: ${err?.message || "Server unreachable"}`,
      };
    }
  }

  /**
   * Sign out and revoke the session on both server and client.
   */
  public async signOut(): Promise<{ success: boolean; message: string }> {
    const session = await extensionStorage.getAuthSession();

    if (session?.token) {
      try {
        const url = `${this.apiBaseUrl}/api/v1/auth/extension/logout`;
        await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.token}`,
          },
        });
      } catch {
        // Continue client-side sign-out even if network is unreachable
      }
    }

    await extensionStorage.clearAuthSession();
    await extensionStorage.saveSettings({ lastSyncTimestamp: undefined, syncEnabled: false });
    historySync.clearCloudCache();

    return {
      success: true,
      message: "Signed out successfully.",
    };
  }

  /**
   * Verify session validity with backend server.
   */
  public async validateWithServer(): Promise<{
    valid: boolean;
    session?: ExtensionAuthSession;
    error?: string;
  }> {
    const session = await this.getSession();
    if (!session) {
      return { valid: false, error: "No active session." };
    }

    try {
      const url = `${this.apiBaseUrl}/api/v1/auth/extension/session`;
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
      });

      if (!response.ok) {
        // Server rejected or session expired on server: clear local
        await extensionStorage.clearAuthSession();
        return { valid: false, error: "Session expired on server." };
      }

      const data = await response.json() as any;
      if (data.authenticated) {
        return { valid: true, session };
      } else {
        await extensionStorage.clearAuthSession();
        return { valid: false, error: "Session invalid." };
      }
    } catch {
      // In offline conditions, rely on local client-side expiry check
      return { valid: true, session };
    }
  }
}

export const extensionAuth = new ExtensionAuthService();
