/**
 * OpenPlate Welcome Page Controller (Part 2)
 */

import { extensionStorage } from "../storage/extensionStorage";

export async function initWelcome(): Promise<void> {
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".mode-option"));
  const savedNote = document.getElementById("welcomeModeSaved") as HTMLElement;

  function renderSelected(mode: "ask" | "auto" | "off") {
    modeButtons.forEach((btn) => {
      const selected = btn.dataset.mode === mode;
      btn.classList.toggle("active", selected);
      btn.setAttribute("aria-checked", String(selected));
    });
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mode = btn.dataset.mode as "ask" | "auto" | "off";
      renderSelected(mode);
      await extensionStorage.saveSettings({ globalMode: mode });
      savedNote.hidden = false;
      setTimeout(() => {
        savedNote.hidden = true;
      }, 1800);
    });
  });

  const settings = await extensionStorage.getSettings();
  renderSelected(extensionStorage.normalizeMode(settings.globalMode));
}

const isTestEnv = typeof process !== "undefined" && Boolean(process.env?.JEST_WORKER_ID);
if (typeof document !== "undefined" && !isTestEnv && !(globalThis as any).__OPENPLATE_TEST__) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initWelcome();
    });
  } else {
    initWelcome();
  }
}
