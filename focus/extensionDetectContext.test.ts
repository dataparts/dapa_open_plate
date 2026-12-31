/**
 * Unit Tests for detectContext (Task 4 & Part 1 Browser Extension)
 *
 * Verifies at least 25 diverse cases:
 * 1. invoice
 * 2. ticket
 * 3. statement
 * 4. screenshot
 * 5. blob URL
 * 6. CDN download with a referrer
 * 7. no-extension file
 * 8. MIME-only detection
 * 9. .tar.gz double extension
 * 10. .tar.bz2 double extension
 * 11. very long name (>150 chars)
 * 12. unicode filename
 * 13. Windows-reserved name (con.pdf)
 * 14. Windows-reserved name (nul.txt)
 * 15. already-standard name
 * 16. duplicate counter "(1)" stripping
 * 17. duplicate counter "- 1" stripping
 * 18. "Copy of" prefix stripping
 * 19. trailing UUID / hash stripping
 * 20. user per-site category override
 * 21. user per-site creator override
 * 22. user per-site title override
 * 23. site hint for chase.com -> report + chase
 * 24. site hint for github.com -> archive + github
 * 25. site hint for booking.com -> ticket + booking
 * 26. two-part TLD registrable domain (.co.uk)
 * 27. two-part TLD registrable domain (.com.au)
 */

import {
  detectContext,
  extractRegistrableDomain,
  extractFileExtension,
  cleanTitleBaseName,
  isCdnHost,
} from "../extension/src/context/detectContext";

describe("detectContext: Pure Synchronous Context Detection", () => {
  const fixedDate = "2026_11_25";

  test("1. invoice detection from filename keyword", () => {
    const res = detectContext({ filename: "invoice_acme.pdf" }, undefined, {}, fixedDate);
    expect(res.category).toBe("invoice");
    expect(res.title).toBe("acme");
    expect(res.standardizedName).toBe("invoice_acme_ENG_2026_11_25.pdf");
    expect(res.confidence).toBe("High");
  });

  test("2. ticket detection from filename keyword", () => {
    const res = detectContext({ filename: "train ticket.pdf" }, undefined, {}, fixedDate);
    expect(res.category).toBe("ticket");
    expect(res.title).toBe("train");
    expect(res.standardizedName).toBe("ticket_train_ENG_2026_11_25.pdf");
  });

  test("3. statement detection from filename keyword", () => {
    const res = detectContext({ filename: "bank_statement.pdf" }, undefined, {}, fixedDate);
    expect(res.category).toBe("report");
    expect(res.title).toBe("bank");
    expect(res.standardizedName).toBe("report_bank_ENG_2026_11_25.pdf");
  });

  test("4. screenshot boilerplate handling", () => {
    const res = detectContext({ filename: "Screenshot (2418).png" }, undefined, {}, fixedDate);
    expect(res.category).toBe("image");
    expect(res.standardizedName).toBe("image_2418_ENG_2026_11_25.png");
  });

  test("5. blob URL origin parsing", () => {
    const res = detectContext(
      {
        filename: "receipt.pdf",
        url: "blob:https://billing.acme.com/39b81b2a-7182-4c22-b5b6-71e847c5d4ef",
      },
      undefined,
      {},
      fixedDate
    );
    expect(res.site).toBe("acme.com");
    expect(res.category).toBe("invoice");
  });

  test("6. CDN download with a referrer: referrer takes precedence", () => {
    const res = detectContext(
      {
        filename: "statement_nov.pdf",
        url: "https://s3.us-west-2.amazonaws.com/bank-exports-prod/file_987123.pdf",
        referrer: "https://portal.mychase.com/accounts/statements",
      },
      undefined,
      {},
      fixedDate
    );
    expect(res.site).toBe("mychase.com");
    expect(res.reasons.some((r) => r.includes("CDN download bypass") || r.includes("preferred over CDN host"))).toBe(true);
  });

  test("7. no-extension file fallback to .nakf", () => {
    const res = detectContext({ filename: "payroll_export" }, undefined, {}, fixedDate);
    expect(res.extension).toBe("nakf");
    expect(res.standardizedName.endsWith(".nakf")).toBe(true);
  });

  test("8. MIME-only extension detection when filename lacks extension", () => {
    const res = detectContext(
      { filename: "monthly_summary", mime: "application/pdf" },
      undefined,
      {},
      fixedDate
    );
    expect(res.extension).toBe("pdf");
    expect(res.category).toBe("report");
    expect(res.standardizedName.endsWith(".pdf")).toBe(true);
  });

  test("9. .tar.gz double extension preservation", () => {
    const res = detectContext({ filename: "linux_kernel.tar.gz" }, undefined, {}, fixedDate);
    expect(res.extension).toBe("tar.gz");
    expect(res.category).toBe("archive");
    expect(res.title).toBe("linux_kernel");
    expect(res.standardizedName).toBe("archive_linux_kernel_ENG_2026_11_25.tar.gz");
  });

  test("10. .tar.bz2 double extension preservation", () => {
    const res = detectContext({ filename: "source_backup.tar.bz2" }, undefined, {}, fixedDate);
    expect(res.extension).toBe("tar.bz2");
    expect(res.category).toBe("archive");
    expect(res.standardizedName).toBe("archive_source_backup_ENG_2026_11_25.tar.bz2");
  });

  test("11. very long filename (>150 chars) cleanly trimmed and tokenized", () => {
    const longName = "very_long_project_proposal_document_with_extremely_detailed_specifications_and_extended_descriptions_for_q4_planning_meeting_notes_draft_v2_final_signed.pdf";
    const res = detectContext({ filename: longName }, undefined, {}, fixedDate);
    expect(res.category).toBe("document");
    expect(res.title.length).toBeGreaterThan(10);
    expect(res.standardizedName.length).toBeLessThan(255);
  });

  test("12. unicode filename handling", () => {
    const res = detectContext({ filename: "reçu_paiement_novembre.pdf" }, undefined, {}, fixedDate);
    expect(res.category).toBe("document");
    expect(res.extension).toBe("pdf");
  });

  test("13. Windows-reserved name 'con.pdf'", () => {
    const res = detectContext({ filename: "con.pdf" }, undefined, {}, fixedDate);
    expect(res.title).toBe("con");
    expect(res.standardizedName).toBe("document_con_ENG_2026_11_25.pdf");
  });

  test("14. Windows-reserved name 'nul.txt'", () => {
    const res = detectContext({ filename: "nul.txt" }, undefined, {}, fixedDate);
    expect(res.title).toBe("nul");
    expect(res.standardizedName).toBe("document_nul_ENG_2026_11_25.txt");
  });

  test("15. already-standardized filename parsing", () => {
    const res = detectContext({ filename: "ticket_train_ENG_2026_11_25.pdf" }, undefined, {}, fixedDate);
    expect(res.category).toBe("ticket");
    expect(res.title).toBe("train");
    expect(res.standardizedName).toBe("ticket_train_ENG_2026_11_25.pdf");
  });

  test("16. strips duplicate counter '(1)'", () => {
    const res = detectContext({ filename: "quarterly_report (1).pdf" }, undefined, {}, fixedDate);
    expect(res.title).toBe("quarterly");
    expect(res.standardizedName).toBe("report_quarterly_ENG_2026_11_25.pdf");
  });

  test("17. strips duplicate counter '- 1'", () => {
    const res = detectContext({ filename: "annual_report-1.pdf" }, undefined, {}, fixedDate);
    expect(res.title).toBe("annual");
    expect(res.standardizedName).toBe("report_annual_ENG_2026_11_25.pdf");
  });

  test("18. strips 'Copy of' prefix", () => {
    const res = detectContext({ filename: "Copy of project_proposal.docx" }, undefined, {}, fixedDate);
    expect(res.title).toBe("project_proposal");
    expect(res.standardizedName).toBe("document_project_proposal_ENG_2026_11_25.docx");
  });

  test("19. strips trailing hex hash / UUID", () => {
    const res = detectContext({ filename: "invoice_acme_a1b2c3d4e5f6.pdf" }, undefined, {}, fixedDate);
    expect(res.title).toBe("acme");
    expect(res.standardizedName).toBe("invoice_acme_ENG_2026_11_25.pdf");
  });

  test("20. user per-site category override takes top priority", () => {
    const overrides = {
      "customcorp.com": { category: "ticket" as const },
    };
    const res = detectContext(
      { filename: "monthly_summary.pdf", url: "https://customcorp.com/file" },
      undefined,
      overrides,
      fixedDate
    );
    expect(res.category).toBe("ticket");
    expect(res.isCanonical).toBe(false);
  });

  test("21. user per-site creator override applied", () => {
    const overrides = {
      "mylab.org": { creator: "lab_director" },
    };
    const res = detectContext(
      { filename: "research_paper.pdf", url: "https://mylab.org/pub" },
      undefined,
      overrides,
      fixedDate
    );
    expect(res.creator).toBe("lab_director");
    expect(res.standardizedName).toBe("document_research_lab_director_ENG_2026_11_25.pdf");
  });

  test("22. user per-site title override applied", () => {
    const overrides = {
      "reportsite.com": { title: "q4_executive_brief" },
    };
    const res = detectContext(
      { filename: "download_9812.pdf", url: "https://reportsite.com/dl" },
      undefined,
      overrides,
      fixedDate
    );
    expect(res.title).toBe("q4_executive_brief");
    expect(res.standardizedName).toBe("document_q4_executive_brief_ENG_2026_11_25.pdf");
  });

  test("23. site hint for chase.com maps category to report and creator to chase", () => {
    const res = detectContext(
      { filename: "statement_nov.pdf", url: "https://chase.com/secure/export" },
      undefined,
      {},
      fixedDate
    );
    expect(res.category).toBe("report");
    expect(res.creator).toBe("chase");
    expect(res.standardizedName).toBe("report_nov_chase_ENG_2026_11_25.pdf");
  });

  test("24. site hint for github.com maps category to archive and creator to github", () => {
    const res = detectContext(
      { filename: "openplate_v1.zip", url: "https://github.com/org/repo/releases" },
      undefined,
      {},
      fixedDate
    );
    expect(res.category).toBe("archive");
    expect(res.creator).toBe("github");
    expect(res.standardizedName).toBe("archive_openplate_v1_github_ENG_2026_11_25.zip");
  });

  test("25. site hint for booking.com maps category to ticket and creator to booking", () => {
    const res = detectContext(
      { filename: "hotel_reservation.pdf", url: "https://booking.com/confirmation" },
      undefined,
      {},
      fixedDate
    );
    expect(res.category).toBe("ticket");
    expect(res.creator).toBe("booking");
    expect(res.standardizedName).toBe("ticket_hotel_reservation_booking_ENG_2026_11_25.pdf");
  });

  test("26. two-part TLD registrable domain extraction (.co.uk)", () => {
    expect(extractRegistrableDomain("https://secure.banking.hsbc.co.uk/download")).toBe("hsbc.co.uk");
  });

  test("27. two-part TLD registrable domain extraction (.com.au)", () => {
    expect(extractRegistrableDomain("https://portal.mygov.gov.au/taxes")).toBe("mygov.gov.au");
  });

  test("28. D4: edge-case URLs (localhost, IP, chrome-extension://, file://, malformed) do not crash", () => {
    const localhostRes = detectContext(
      { filename: "download_1.dat", url: "http://localhost:7331/download_1.dat" },
      undefined,
      {},
      fixedDate
    );
    expect(localhostRes.site).toBe("localhost");
    expect(localhostRes.confidence).toBe("Low");

    const ipRes = detectContext(
      { filename: "file_2.dat", url: "http://192.168.1.10/file_2.dat" },
      undefined,
      {},
      fixedDate
    );
    expect(ipRes.site).toBe("192.168.1.10");
    expect(ipRes.confidence).toBe("Low");

    const extRes = detectContext(
      { filename: "export.dat", url: "chrome-extension://abcdefghijklmnop/options.html" },
      undefined,
      {},
      fixedDate
    );
    expect(extRes.site).toBe("local");
    expect(extRes.confidence).toBe("Low");

    const fileRes = detectContext(
      { filename: "raw_3.dat", url: "file:///C:/Users/demo/raw_3.dat" },
      undefined,
      {},
      fixedDate
    );
    expect(fileRes.site).toBe("local");
    expect(fileRes.confidence).toBe("Low");

    const badRes = detectContext(
      { filename: "data.dat", url: ":::not-a-valid-url///" },
      undefined,
      {},
      fixedDate
    );
    expect(badRes.site).toBe("local");
    expect(badRes.confidence).toBe("Low");
  });
});
