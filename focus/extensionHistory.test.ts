/**
 * Tests for Extension History (Task 3.9)
 *
 * Verifies local history storage that survives browser restarts,
 * search filtering, copy, JSON/CSV export, and safe clearing.
 */

import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DEFAULT_NAMING_PREFERENCES } from "../extension/src/storage/types";

describe("Phase 3, Task 3.9 — Extension History", () => {
  let storage: ExtensionStorageService;

  beforeEach(() => {
    storage = new ExtensionStorageService();
  });

  test("records standardization history with timestamp, mode, and canonical status", async () => {
    await storage.recordStandardization({
      rawName: "quarterly_financial_report.pdf",
      standardizedName: "gogl_rprt_qfinancial_usen_2026_11_23.pdf",
      domain: "google.com",
      mode: "suggest",
      isCanonical: true,
    });

    const history = await storage.getHistory();
    expect(history.length).toBe(1);
    expect(history[0].rawName).toBe("quarterly_financial_report.pdf");
    expect(history[0].standardizedName).toBe("gogl_rprt_qfinancial_usen_2026_11_23.pdf");
    expect(history[0].domain).toBe("google.com");
    expect(history[0].mode).toBe("suggest");
    expect(history[0].isCanonical).toBe(true);
    expect(history[0].id).toBeDefined();
    expect(history[0].timestamp).toBeDefined();
  });

  test("survives simulated browser restarts by preserving local storage state", async () => {
    // Session 1: Record standardizations
    await storage.recordStandardization({
      rawName: "flight_ticket.pdf",
      standardizedName: "dapa_tckt_doc_usen_2026_11_23.pdf",
      domain: "airline.com",
      mode: "suggest",
      isCanonical: true,
    });
    await storage.recordStandardization({
      rawName: "bank_statement.pdf",
      standardizedName: "chse_sttm_doc_usen_2026_11_23.pdf",
      domain: "chase.com",
      mode: "auto",
      isCanonical: true,
    });

    const historyBefore = await storage.getHistory();
    expect(historyBefore.length).toBe(2);

    // Session 2: Simulated browser restart (new storage instance initialized with prior persisted state)
    const currentSettings = await storage.getSettings();
    const restartedStorage = new ExtensionStorageService(currentSettings);
    const historyAfter = await restartedStorage.getHistory();

    expect(historyAfter.length).toBe(2);
    expect(historyAfter[0].domain).toBe("chase.com");
    expect(historyAfter[1].domain).toBe("airline.com");
  });

  test("searches history by raw filename, standardized filename, or domain (case-insensitive)", async () => {
    await storage.recordStandardization({
      rawName: "october_payroll_invoice.pdf",
      standardizedName: "corp_invc_pyrl_usen_2026_10_31.pdf",
      domain: "intranet.corp",
      mode: "suggest",
      isCanonical: true,
    });
    await storage.recordStandardization({
      rawName: "amazon_order_receipt.pdf",
      standardizedName: "amzn_rcpt_ordr_usen_2026_11_15.pdf",
      domain: "amazon.com",
      mode: "auto",
      isCanonical: true,
    });
    await storage.recordStandardization({
      rawName: "docker_cheatsheet.png",
      standardizedName: "dckr_cht_img_usen_2026_09_01.png",
      domain: "github.com",
      mode: "suggest",
      isCanonical: false,
    });

    // Search by raw name
    const searchRaw = await storage.searchHistory("payroll");
    expect(searchRaw.length).toBe(1);
    expect(searchRaw[0].rawName).toBe("october_payroll_invoice.pdf");

    // Search by standardized name
    const searchStd = await storage.searchHistory("rcpt_ordr");
    expect(searchStd.length).toBe(1);
    expect(searchStd[0].domain).toBe("amazon.com");

    // Search by domain
    const searchDomain = await storage.searchHistory("github.com");
    expect(searchDomain.length).toBe(1);
    expect(searchDomain[0].standardizedName).toBe("dckr_cht_img_usen_2026_09_01.png");

    // Empty search query returns all
    const all = await storage.searchHistory("");
    expect(all.length).toBe(3);

    // No match returns empty
    const noMatch = await storage.searchHistory("nonexistent_term");
    expect(noMatch.length).toBe(0);
  });

  test("exports history as valid JSON string", async () => {
    await storage.recordStandardization({
      rawName: "data.csv",
      standardizedName: "gogl_data_csv_usen_2026_11_23.csv",
      domain: "google.com",
      mode: "suggest",
      isCanonical: true,
    });

    const jsonStr = await storage.exportHistoryJson();
    const parsed = JSON.parse(jsonStr);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBe(1);
    expect(parsed[0].rawName).toBe("data.csv");
    expect(parsed[0].standardizedName).toBe("gogl_data_csv_usen_2026_11_23.csv");
  });

  test("exports history as valid RFC 4180 CSV string with headers and escaped fields", async () => {
    await storage.recordStandardization({
      rawName: 'file with "quotes" and, commas.pdf',
      standardizedName: "site_file_doc_usen_2026_11_23.pdf",
      domain: "example.com",
      mode: "suggest",
      isCanonical: true,
    });

    const csvStr = await storage.exportHistoryCsv();
    const lines = csvStr.trim().split("\n");
    expect(lines.length).toBe(2);
    expect(lines[0]).toBe("id,timestamp,domain,mode,isCanonical,rawName,standardizedName");
    expect(lines[1]).toContain('"file with ""quotes"" and, commas.pdf"');
    expect(lines[1]).toContain('"site_file_doc_usen_2026_11_23.pdf"');
  });

  test("clearing history removes only the extension history and leaves settings intact", async () => {
    // Configure custom setting
    await storage.saveSettings({
      preferences: {
        ...DEFAULT_NAMING_PREFERENCES,
        placeOverride: "myco",
      },
      customSites: { "myco.internal": "myco" },
    });

    // Record history
    await storage.recordStandardization({
      rawName: "doc1.pdf",
      standardizedName: "myco_doc1_pdf_usen_2026_11_23.pdf",
      domain: "myco.internal",
      mode: "suggest",
      isCanonical: false,
    });

    expect((await storage.getHistory()).length).toBe(1);

    // Clear history
    await storage.clearHistory();

    // Verify history is empty
    expect((await storage.getHistory()).length).toBe(0);

    // Verify settings and custom preferences remain completely intact
    const settings = await storage.getSettings();
    expect(settings.preferences.placeOverride).toBe("myco");
    expect(settings.customSites["myco.internal"]).toBe("myco");
    expect(settings.globalMode).toBe("suggest");
  });

  test("maintains a maximum history buffer (50 records) using FIFO eviction", async () => {
    for (let i = 0; i < 60; i++) {
      await storage.recordStandardization({
        rawName: `test_item_${i}.pdf`,
        standardizedName: `site_item_${i}_usen_2026_11_23.pdf`,
        domain: "example.com",
        mode: "suggest",
        isCanonical: true,
      });
    }

    const history = await storage.getHistory();
    expect(history.length).toBe(50);
    // Most recent is item 59
    expect(history[0].rawName).toBe("test_item_59.pdf");
    // Oldest retained is item 10
    expect(history[49].rawName).toBe("test_item_10.pdf");
  });
});
