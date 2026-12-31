/**
 * Golden Parity Tests: Shared Naming Engine vs Browser Extension Entry Points
 *
 * Verifies that the website and extension produce 100% identical standardized filenames
 * across at least 20 fixed inputs with an injected date per Part 1 specifications.
 */

import { generateFileName } from "../src/engine";
import { detectContext } from "../extension/src/context/detectContext";

describe("Golden Parity: Shared Engine vs Browser Extension", () => {
  const injectedDate = "2026_11_25";

  const goldenTestCases: Array<{
    input: string;
    expected: string;
    category: string;
  }> = [
    {
      input: "invoice_october.pdf",
      expected: "invoice_october_ENG_2026_11_25.pdf",
      category: "invoice",
    },
    {
      input: "train ticket.pdf",
      expected: "ticket_train_ENG_2026_11_25.pdf",
      category: "ticket",
    },
    {
      input: "bank_statement.pdf",
      expected: "report_bank_ENG_2026_11_25.pdf",
      category: "report",
    },
    {
      input: "quarterly_report.pdf",
      expected: "report_quarterly_ENG_2026_11_25.pdf",
      category: "report",
    },
    {
      input: "flight_boarding_pass.pdf",
      expected: "ticket_boarding_pass_ENG_2026_11_25.pdf",
      category: "ticket",
    },
    {
      input: "concert_ticket.pdf",
      expected: "ticket_concert_ENG_2026_11_25.pdf",
      category: "ticket",
    },
    {
      input: "podcast_episode_12.mp3",
      expected: "audio_episode_12_ENG_2026_11_25.mp3",
      category: "audio",
    },
    {
      input: "nature_recording.wav",
      expected: "audio_nature_ENG_2026_11_25.wav",
      category: "audio",
    },
    {
      input: "vacation_photo.jpg",
      expected: "image_vacation_ENG_2026_11_25.jpg",
      category: "image",
    },
    {
      input: "profile_picture.png",
      expected: "image_profile_ENG_2026_11_25.png",
      category: "image",
    },
    {
      input: "tutorial_video.mp4",
      expected: "video_tutorial_ENG_2026_11_25.mp4",
      category: "video",
    },
    {
      input: "backup_bundle.zip",
      expected: "archive_backup_ENG_2026_11_25.zip",
      category: "archive",
    },
    {
      input: "project_archive.zip",
      expected: "archive_project_ENG_2026_11_25.zip",
      category: "archive",
    },
    {
      input: "nda_contract.docx",
      expected: "document_nda_ENG_2026_11_25.docx",
      category: "document",
    },
    {
      input: "meeting_notes.txt",
      expected: "document_meeting_notes_ENG_2026_11_25.txt",
      category: "document",
    },
    {
      input: "google_chrome_passwords.csv",
      expected: "document_google_chrome_passwords_ENG_2026_11_25.csv",
      category: "document",
    },
    {
      input: "employee_handbook.pdf",
      expected: "document_employee_handbook_ENG_2026_11_25.pdf",
      category: "document",
    },
    {
      input: "sales_analysis.xlsx",
      expected: "report_sales_ENG_2026_11_25.xlsx",
      category: "report",
    },
    {
      input: "electric_bill.pdf",
      expected: "invoice_electric_ENG_2026_11_25.pdf",
      category: "invoice",
    },
    {
      input: "conference_summary.pdf",
      expected: "report_conference_ENG_2026_11_25.pdf",
      category: "report",
    },
    {
      input: "medical_certificate.pdf",
      expected: "document_medical_certificate_ENG_2026_11_25.pdf",
      category: "document",
    },
    {
      input: "movie_clip.mov",
      expected: "video_clip_ENG_2026_11_25.mov",
      category: "video",
    },
  ];

  test("contains at least 20 golden test cases", () => {
    expect(goldenTestCases.length).toBeGreaterThanOrEqual(20);
  });

  goldenTestCases.forEach(({ input, expected, category }) => {
    test(`parity for '${input}' -> '${expected}'`, () => {
      // 1. Website / Shared Engine Entry Point
      const engineResult = generateFileName(input, {
        date: injectedDate,
        language: "ENG",
      });

      // 2. Extension detectContext Entry Point
      const extensionResult = detectContext(
        {
          filename: input,
          url: "https://example.com/downloads/" + input,
        },
        undefined,
        {},
        injectedDate
      );

      // Verify exact parity between both entry points
      expect(extensionResult.standardizedName).toBe(engineResult.generatedName);
      expect(extensionResult.standardizedName).toBe(expected);
      expect(extensionResult.category).toBe(category);
    });
  });
});
