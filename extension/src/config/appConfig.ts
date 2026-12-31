/**
 * OpenPlate Extension Configuration
 * Values can be overridden at build time via OPENPLATE_WEB_URL and OPENPLATE_API_URL.
 */

export const APP_CONFIG = {
  webBaseUrl: "__OPENPLATE_WEB_URL__",
  apiBaseUrl: "__OPENPLATE_API_URL__",
};

export function getWebBaseUrl(): string {
  const raw = APP_CONFIG.webBaseUrl;
  if (!raw || raw.startsWith("__OPENPLATE_")) {
    return "http://localhost:5173";
  }
  return raw.replace(/\/+$/, "");
}

export function getApiBaseUrl(): string {
  const raw = APP_CONFIG.apiBaseUrl;
  if (!raw || raw.startsWith("__OPENPLATE_")) {
    return "http://localhost:3000";
  }
  return raw.replace(/\/+$/, "");
}

export function getHistoryPageUrl(): string {
  return `${getWebBaseUrl()}/?view=history`;
}
