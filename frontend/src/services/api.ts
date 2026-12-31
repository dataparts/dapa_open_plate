import {
  CreatePlateResponse,
  StoredPlateResponse,
  AuthResponse,
  AuthConfigResponse,
  UserProfile,
  UserPreferences,
  HistoryListResponse,
  HistorySyncResult,
  CloudHistoryRecord
} from "../types/plate";
import {
  generateFileName,
  generateTransformationTrace,
  decodeFileName,
  validateOpenPlateName,
  StructuredPlateInput,
  TransformationTrace,
  DecodedPlateName,
  ValidationResult
} from "../../../src/engine";

function getApiBaseUrl(): string {
  try {
    const metaEnv = (new Function("return typeof import.meta !== 'undefined' ? import.meta.env : undefined"))();
    if (metaEnv && metaEnv.VITE_API_BASE_URL) {
      return String(metaEnv.VITE_API_BASE_URL).trim().replace(/\/+$/, "");
    }
  } catch {
    // ignore
  }

  if (typeof process !== "undefined" && process.env && process.env.VITE_API_BASE_URL) {
    return String(process.env.VITE_API_BASE_URL).trim().replace(/\/+$/, "");
  }

  return "";
}

const API_BASE_URL = getApiBaseUrl();
const AUTH_TOKEN_STORAGE_KEY = "openplate_auth_token";

export class ApiError extends Error {
  public statusCode?: number;
  public code?: string;

  constructor(message: string, statusCode?: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Auth Token Management (Session Token Stored in Browser LocalStorage)
 */
export function getStoredAuthToken(): string | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return null;
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // ignore
  }
}

/**
 * Helper to execute fetch requests with consistent error handling and timeout.
 */
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(options.headers || {});
  const token = getStoredAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    return response;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Request timed out. The server took too long to respond.");
    }
    if (err instanceof TypeError) {
      throw new ApiError(
        "Unable to reach the Open Plate API. Please ensure the backend server is running."
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function handleResponseError(response: Response, defaultMessage: string): Promise<never> {
  let errorMessage = defaultMessage;
  let errorCode: string | undefined;

  try {
    const errorData = (await response.json()) as any;
    if (errorData && typeof errorData.error === "object") {
      errorMessage = errorData.error.message || errorMessage;
      errorCode = errorData.error.code;
    } else if (typeof errorData?.error === "string") {
      errorMessage = errorData.error;
    } else if (errorData?.message) {
      errorMessage = errorData.message;
    }
  } catch {
    // JSON parse failed; use default message
  }

  throw new ApiError(errorMessage, response.status, errorCode);
}

// ===========================================================================
// Core Engine (Offline & Pure Naming)
// ===========================================================================

/**
 * Generate standardized filename locally using the shared naming engine,
 * falling back to API persistence if online or generating a client-side record.
 */
export function generateLocalPlate(
  input: string | StructuredPlateInput,
  options?: { date?: Date | string; language?: string }
): { generatedName: string; trace: TransformationTrace } {
  const { generatedName } = generateFileName(input, options);
  const trace = generateTransformationTrace(input, options);
  return { generatedName, trace };
}

/**
 * Decode a standardized filename using the shared engine.
 */
export function decodeLocalPlate(filename: string): DecodedPlateName | null {
  return decodeFileName(filename);
}

/**
 * Validate a candidate standardized filename using the shared engine.
 */
export function validateLocalPlate(filename: string): ValidationResult {
  return validateOpenPlateName(filename);
}

/**
 * Submit a raw filename to generate and persist an Open Plate standardized name.
 */
export async function createPlate(fileName: string): Promise<CreatePlateResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/plate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ fileName }),
  });

  if (!response.ok) {
    await handleResponseError(response, "An error occurred while creating the plate.");
  }

  return (await response.json()) as CreatePlateResponse;
}

/**
 * Retrieve a stored Open Plate record by its UUID.
 */
export async function getPlate(id: string): Promise<StoredPlateResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/plate/${encodeURIComponent(id)}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    await handleResponseError(response, "An error occurred while retrieving the plate.");
  }

  return (await response.json()) as StoredPlateResponse;
}

// ===========================================================================
// Phase 4: Authentication & User Accounts API
// ===========================================================================

/**
 * Get public authentication configuration (e.g. check if Google OAuth is configured).
 */
export async function getAuthConfig(): Promise<AuthConfigResponse> {
  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/config`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      return (await response.json()) as AuthConfigResponse;
    }
  } catch {
    // If backend unavailable or older version, return fallback
  }
  return { googleAuthEnabled: false, googleClientId: null, emailOtpEnabled: false };
}

/**
 * Step 1 of Email OTP Registration: request a 6-digit verification code.
 */
export async function requestEmailOtp(email: string): Promise<{ success: boolean; message: string; expiresInSeconds: number }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/otp/request`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    await handleResponseError(response, "Could not send verification code.");
  }

  return (await response.json()) as { success: boolean; message: string; expiresInSeconds: number };
}

/**
 * Step 2 of Email OTP Registration: verify the 6-digit code.
 */
export async function verifyEmailOtp(email: string, code: string): Promise<{ success: boolean; verificationToken: string }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/otp/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email, code }),
  });

  if (!response.ok) {
    await handleResponseError(response, "Verification code is invalid or expired.");
  }

  return (await response.json()) as { success: boolean; verificationToken: string };
}

/**
 * Step 3 of Email OTP Registration: complete account creation and sign in.
 */
export async function completeEmailOtpRegistration(data: {
  email: string;
  verificationToken: string;
  password: string;
  name?: string;
}): Promise<AuthResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/otp/complete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    await handleResponseError(response, "Could not complete account registration.");
  }

  const result = (await response.json()) as AuthResponse;
  if (result.session?.token) {
    setStoredAuthToken(result.session.token);
  }
  return result;
}

/**
 * Register a new user with email, password, and optional name.
 */
export async function registerAccount(data: { email: string; password: string; name?: string }): Promise<AuthResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    await handleResponseError(response, "Registration failed. Please check your credentials.");
  }

  const result = (await response.json()) as AuthResponse;
  if (result.session?.token) {
    setStoredAuthToken(result.session.token);
  }
  return result;
}

/**
 * Log in with email and password.
 */
export async function loginAccount(data: { email: string; password: string }): Promise<AuthResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    await handleResponseError(response, "Sign-in failed. Please verify your email and password.");
  }

  const result = (await response.json()) as AuthResponse;
  if (result.session?.token) {
    setStoredAuthToken(result.session.token);
  }
  return result;
}

/**
 * Authenticate with a Google ID token.
 */
export async function loginWithGoogle(idToken: string): Promise<AuthResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/google`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ idToken }),
  });

  if (!response.ok) {
    await handleResponseError(response, "Google sign-in failed. Please verify your Google account.");
  }

  const result = (await response.json()) as AuthResponse;
  if (result.session?.token) {
    setStoredAuthToken(result.session.token);
  }
  return result;
}

/**
 * Log out and revoke active server session.
 */
export async function logoutAccount(): Promise<void> {
  try {
    await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: {
        Accept: "application/json",
      },
    });
  } finally {
    setStoredAuthToken(null);
  }
}

/**
 * Get current authenticated user profile and preferences.
 */
export async function getCurrentUser(): Promise<{ user: UserProfile; preferences: UserPreferences } | null> {
  const token = getStoredAuthToken();
  if (!token) return null;

  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/me`, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });

    if (response.status === 401) {
      setStoredAuthToken(null);
      return null;
    }

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as { user: UserProfile; preferences: UserPreferences };
  } catch {
    // If backend offline or network error, return null without throwing
    return null;
  }
}

/**
 * Update account settings (display name or naming preferences).
 */
export async function updateAccountSettings(data: {
  name?: string;
  preferences?: UserPreferences;
}): Promise<{ user: UserProfile; preferences: UserPreferences }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/settings`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to update account settings.");
  }

  return (await response.json()) as { user: UserProfile; preferences: UserPreferences };
}

/**
 * Permanently delete the authenticated user account and all cascaded data.
 */
export async function deleteAccount(): Promise<void> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/account`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to delete account.");
  }

  setStoredAuthToken(null);
}

// ===========================================================================
// Phase 4: Synchronized Cloud History API
// ===========================================================================

/**
 * Fetch paginated history records for authenticated user.
 */
export async function getCloudHistory(options?: {
  page?: number;
  limit?: number;
  q?: string;
}): Promise<HistoryListResponse> {
  const params = new URLSearchParams();
  if (options?.page) params.set("page", String(options.page));
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.q) params.set("q", options.q);

  const queryStr = params.toString() ? `?${params.toString()}` : "";
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/history${queryStr}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to fetch cloud history.");
  }

  return (await response.json()) as HistoryListResponse;
}

/**
 * Add an individual history record to cloud history (strictly user-scoped).
 */
export async function addCloudHistoryRecord(data: {
  rawName: string;
  standardizedName: string;
  domain?: string | null;
  mode?: string | null;
  isCanonical?: boolean;
}): Promise<CloudHistoryRecord> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/history`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to store record in cloud history.");
  }

  const json = (await response.json()) as any;
  return json.record;
}

/**
 * Delete a single cloud history record.
 */
export async function deleteCloudHistoryRecord(recordId: string): Promise<void> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/history/${encodeURIComponent(recordId)}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to delete history record.");
  }
}

/**
 * Clear all cloud history for the authenticated user.
 */
export async function clearCloudHistory(): Promise<{ deletedCount: number }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/history`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to clear history.");
  }

  const json = (await response.json()) as any;
  return { deletedCount: json.deletedCount || 0 };
}

/**
 * Synchronize local client records with the account history.
 */
export async function syncCloudHistory(
  clientRecords: Array<{ rawName: string; standardizedName: string; domain?: string | null; createdAt?: string }>,
  lastSyncTimestamp?: string
): Promise<HistorySyncResult> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/history/sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ clientRecords, lastSyncTimestamp }),
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to sync history.");
  }

  return (await response.json()) as HistorySyncResult;
}

/**
 * Trigger export download for cloud history (JSON or CSV).
 */
export async function exportCloudHistory(format: "json" | "csv" = "json"): Promise<void> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/v1/history/export?format=${format}`, {
    method: "GET",
  });

  if (!response.ok) {
    await handleResponseError(response, "Failed to export history.");
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = `openplate_history.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(downloadUrl);
}
