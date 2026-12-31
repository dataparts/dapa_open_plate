/**
 * @jest-environment jsdom
 */

import * as fs from "fs";
import * as path from "path";
import { initPopup, PopupController } from "../extension/src/popup/popup";
import { initOptions } from "../extension/src/options/options";
import { extensionStorage } from "../extension/src/storage/extensionStorage";
import { PendingDownloadRecord } from "../extension/src/storage/types";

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

describe("Extension Part 2 UI — Popup & Options Component Tests", () => {
  beforeEach(() => {
    (globalThis as any).__OPENPLATE_TEST__ = true;
    delete (globalThis as any).chrome;
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe("Popup States & Interactions", () => {
    let controller: PopupController | null = null;

    afterEach(() => {
      if (controller) {
        controller.destroy();
        controller = null;
      }
    });

    test("Idle state renders ready copy, recent 3 files, and has NO Detected Domain block", async () => {
      await extensionStorage.saveSettings({
        globalMode: "ask",
        recentStandardizations: [
          {
            id: "1",
            rawName: "a.pdf",
            standardizedName: "invoice_acme_ENG_2026_11_25.pdf",
            domain: "acme.com",
            timestamp: new Date().toISOString(),
            mode: "ask",
            isCanonical: true,
          },
          {
            id: "2",
            rawName: "b.pdf",
            standardizedName: "ticket_train_ENG_2026_11_25.pdf",
            domain: "amtrak.com",
            timestamp: new Date().toISOString(),
            mode: "ask",
            isCanonical: true,
          },
          {
            id: "3",
            rawName: "c.pdf",
            standardizedName: "report_q3_ENG_2026_11_25.pdf",
            domain: "chase.com",
            timestamp: new Date().toISOString(),
            mode: "ask",
            isCanonical: true,
          },
          {
            id: "4",
            rawName: "d.pdf",
            standardizedName: "document_old_ENG_2026_11_24.pdf",
            domain: "example.com",
            timestamp: new Date().toISOString(),
            mode: "ask",
            isCanonical: true,
          },
        ],
      });

      document.body.innerHTML = extractBody(POPUP_HTML);
      controller = await initPopup();

      expect(controller.getCurrentState()).toBe("idle");
      expect(document.body.textContent).toContain(
        "Ready. OpenPlate suggests a name when you download a file."
      );
      expect(document.body.textContent).not.toContain("Detected Domain");
      expect(document.body.textContent).not.toContain("Current Context");

      const recentItems = document.querySelectorAll(".recent-item");
      expect(recentItems.length).toBe(3);
      expect(document.getElementById("btnOpenHistory")).not.toBeNull();
    });

    test("Mode segmented control switches mode via click and keyboard arrows", async () => {
      await extensionStorage.saveSettings({ globalMode: "ask" });
      document.body.innerHTML = extractBody(POPUP_HTML);
      controller = await initPopup();

      const tabAsk = document.getElementById("modeTabAsk") as HTMLButtonElement;
      const tabAuto = document.getElementById("modeTabAuto") as HTMLButtonElement;
      const tabOff = document.getElementById("modeTabOff") as HTMLButtonElement;
      const helpText = document.getElementById("modeHelpText") as HTMLElement;

      expect(tabAsk.getAttribute("aria-selected")).toBe("true");
      expect(helpText.textContent).toContain("Prompts you");

      // ArrowRight to Auto
      tabAsk.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      await new Promise((r) => setTimeout(r, 10));
      expect(tabAuto.getAttribute("aria-selected")).toBe("true");
      expect(helpText.textContent).toContain("high-confidence");

      // Click Off
      tabOff.click();
      await new Promise((r) => setTimeout(r, 10));
      expect(tabOff.getAttribute("aria-selected")).toBe("true");
      expect(helpText.textContent).toContain("original server-provided");
    });

    test("Prompt state renders color-coded long wrapping filename, lands focus on primary action, and Enter confirms", async () => {
      const sendMessageMock = jest.fn().mockResolvedValue({ success: true });
      (globalThis as any).chrome = {
        runtime: { sendMessage: sendMessageMock },
      };

      document.body.innerHTML = extractBody(POPUP_HTML);
      controller = await initPopup();

      const longSuggested =
        "report_very_long_quarterly_financial_analysis_statement_for_north_america_operations_ENG_2026_11_25.pdf";
      const pending: PendingDownloadRecord = {
        id: "42",
        downloadId: 42,
        url: "https://chase.com/export.pdf",
        originalFilename: "very_long_original_export_file_name_from_portal_2026_final_v2.pdf",
        suggestedFilename: longSuggested,
        currentEditedFilename: longSuggested,
        domain: "chase.com",
        category: "report",
        title: "very_long_quarterly_financial_analysis_statement_for_north_america_operations",
        confidence: "High",
        reasons: ["Site hint for chase.com mapped category to 'report'"],
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      controller.setState("prompt", pending);

      expect(controller.getCurrentState()).toBe("prompt");
      const suggestedEl = document.getElementById("promptSuggestedSegments") as HTMLElement;
      expect(suggestedEl.classList.contains("mono-wrap")).toBe(true);
      expect(suggestedEl.textContent).toBe(longSuggested);
      expect(suggestedEl.querySelector(".seg-category")?.textContent).toBe("report");
      expect(suggestedEl.querySelector(".seg-lang")?.textContent).toBe("ENG");
      expect(suggestedEl.querySelector(".seg-date")?.textContent).toBe("2026_11_25");
      expect(suggestedEl.querySelector(".seg-ext")?.textContent).toBe("pdf");

      const btnRename = document.getElementById("btnRenameDownload") as HTMLButtonElement;
      expect(document.activeElement).toBe(btnRename);

      // Press Enter to confirm
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));

      expect(sendMessageMock).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "CONFIRM_DOWNLOAD",
          payload: expect.objectContaining({ downloadId: 42 }),
        })
      );
      expect(controller.getCurrentState()).toBe("done");
      expect(document.getElementById("doneSavedName")?.textContent).toBe(longSuggested);
    });

    test("Edit grid displays labels, help text, and validation messages", async () => {
      document.body.innerHTML = extractBody(POPUP_HTML);
      controller = await initPopup();

      const pending: PendingDownloadRecord = {
        id: "7",
        downloadId: 7,
        url: "https://acme.com/inv.pdf",
        originalFilename: "inv.pdf",
        suggestedFilename: "invoice_inv_ENG_2026_11_25.pdf",
        currentEditedFilename: "invoice_inv_ENG_2026_11_25.pdf",
        domain: "acme.com",
        category: "invoice",
        title: "inv",
        confidence: "Medium",
        reasons: ["Category detected from filename"],
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      controller.setState("prompt", pending);

      const btnToggleEdit = document.getElementById("btnToggleEdit") as HTMLButtonElement;
      btnToggleEdit.click();

      const editPanel = document.getElementById("editGridPanel") as HTMLElement;
      expect(editPanel.hidden).toBe(false);
      expect(editPanel.textContent).toContain("3-letter uppercase");
      expect(editPanel.textContent).toContain("YYYY_MM_DD format");

      const editTitle = document.getElementById("editTitle") as HTMLInputElement;
      const editTitleError = document.getElementById("editTitleError") as HTMLElement;
      editTitle.value = "";
      editTitle.dispatchEvent(new Event("input", { bubbles: true }));
      expect(editTitleError.hidden).toBe(false);
      expect(editTitleError.textContent).toContain("Title is required");

      const editLanguage = document.getElementById("editLanguage") as HTMLInputElement;
      const editLangError = document.getElementById("editLangError") as HTMLElement;
      editLanguage.value = "EN";
      editLanguage.dispatchEvent(new Event("input", { bubbles: true }));
      expect(editLangError.hidden).toBe(false);
      expect(editLangError.textContent).toContain("3-letter uppercase");

      const editDate = document.getElementById("editDate") as HTMLInputElement;
      const editDateError = document.getElementById("editDateError") as HTMLElement;
      editDate.value = "2026-11-25";
      editDate.dispatchEvent(new Event("input", { bubbles: true }));
      expect(editDateError.hidden).toBe(false);
      expect(editDateError.textContent).toContain("YYYY_MM_DD");
    });

    test("Done, Skipped, Error, and Smart Context states render properly", async () => {
      await extensionStorage.saveSettings({ smartContextSites: ["docs.example.com"] });
      (globalThis as any).chrome = {
        permissions: { contains: jest.fn().mockResolvedValue(false) },
      };

      document.body.innerHTML = extractBody(POPUP_HTML);
      controller = await initPopup();

      controller.setState("done", "invoice_acme_ENG_2026_11_25.pdf");
      expect(document.getElementById("stateDone")?.hidden).toBe(false);
      expect(document.getElementById("doneSavedName")?.textContent).toBe(
        "invoice_acme_ENG_2026_11_25.pdf"
      );

      controller.setState("skipped", { reason: "executable" });
      expect(document.getElementById("stateSkipped")?.hidden).toBe(false);
      expect(document.getElementById("skippedReasonText")?.textContent).toContain("executable");
      expect(document.getElementById("btnSkippedAction")?.hidden).toBe(false);

      controller.setState("error");
      expect(document.getElementById("stateError")?.hidden).toBe(false);
      expect(document.getElementById("stateError")?.textContent).toContain(
        "Couldn't suggest a name. Your download continues with its original name."
      );

      controller.setState("prompt", {
        id: "9",
        downloadId: 9,
        url: "https://docs.example.com/file.pdf",
        originalFilename: "file.pdf",
        suggestedFilename: "document_file_ENG_2026_11_25.pdf",
        currentEditedFilename: "document_file_ENG_2026_11_25.pdf",
        domain: "docs.example.com",
        category: "document",
        title: "file",
        confidence: "Low",
        reasons: ["Default category"],
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      await new Promise((r) => setTimeout(r, 15));
      expect(document.getElementById("smartContextBanner")?.hidden).toBe(false);
    });
  });

  describe("Options Page", () => {
    test("Renders 6 left-nav sections, no default-language setting, saves feedback, and resets with confirmation", async () => {
      document.body.innerHTML = extractBody(OPTIONS_HTML);
      await initOptions();

      const navBtns = document.querySelectorAll(".nav-btn");
      expect(navBtns.length).toBe(6);

      // Verify NO default-language input exists in Naming or General
      expect(document.body.textContent).not.toContain("Language Code (4-letter)");
      expect(document.getElementById("prefLanguage")).toBeNull();

      // Switch to General timeout -> triggers Saved feedback
      const timeoutInput = document.getElementById("inputTimeoutSeconds") as HTMLInputElement;
      timeoutInput.value = "35";
      timeoutInput.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 15));

      const saveFeedback = document.getElementById("saveFeedback") as HTMLElement;
      expect(saveFeedback.hidden).toBe(false);
      expect(saveFeedback.textContent).toBe("Saved");

      // Reset to defaults with confirmation
      const btnReset = document.getElementById("btnResetDefaults") as HTMLButtonElement;
      const confirmBox = document.getElementById("resetConfirmBox") as HTMLElement;
      btnReset.click();
      expect(confirmBox.hidden).toBe(false);

      const btnConfirmReset = document.getElementById("btnConfirmReset") as HTMLButtonElement;
      btnConfirmReset.click();
      await new Promise((r) => setTimeout(r, 15));

      expect(confirmBox.hidden).toBe(true);
      expect(timeoutInput.value).toBe("20");
    });
  });
});
