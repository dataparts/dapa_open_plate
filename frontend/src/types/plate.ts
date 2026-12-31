import { TransformationTrace } from "../../../src/engine";

export interface CreatePlateRequest {
  fileName: string;
}

export interface CreatePlateResponse {
  id: string;
  generatedName: string;
}

export interface StoredPlateResponse {
  id: string;
  rawName: string;
  generatedName: string;
  createdAt: string;
}

export interface ApiErrorResponse {
  error: {
    code?: string;
    message?: string;
  } | string;
}

export interface SessionPlateRecord {
  id: string;
  rawName: string;
  generatedName: string;
  createdAt: string;
  trace?: TransformationTrace;
}

export type ProcessingStatus = "ready" | "processing" | "success" | "error";

export interface SelectedFileItem {
  id: string; // unique internal tracking id
  file?: File; // original browser File object (present if selected/dropped)
  rawName: string;
  generatedName?: string;
  recordId?: string; // UUID from backend
  status: ProcessingStatus;
  error?: string;
  copied?: boolean;
  downloaded?: boolean;
  trace?: TransformationTrace;
}

// ---------------------------------------------------------------------------
// Phase 4: Account, Auth, and History Types
// ---------------------------------------------------------------------------

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  authProvider: "local" | "google";
  createdAt: string;
}

export interface UserPreferences {
  syncEnabled?: boolean;
  language?: string;
  dateFormat?: string;
  customAbbreviations?: Record<string, string>;
  [key: string]: unknown;
}

export interface AuthSession {
  token: string;
  expiresAt: string;
}

export interface AuthResponse {
  success: boolean;
  user: UserProfile;
  session: AuthSession;
}

export interface AuthConfigResponse {
  googleAuthEnabled: boolean;
  googleClientId: string | null;
  emailOtpEnabled?: boolean;
}

export interface CloudHistoryRecord {
  id: string;
  userId: string;
  rawName: string;
  standardizedName: string;
  domain: string | null;
  mode: string | null;
  isCanonical: boolean;
  createdAt: string;
}

export interface HistoryListResponse {
  records: CloudHistoryRecord[];
  pagination: {
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
  };
}

export interface HistorySyncResult {
  success: boolean;
  serverRecords: CloudHistoryRecord[];
  syncedAt: string;
  countSynced: number;
}
