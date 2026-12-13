import {
  loadLocalHistory,
  saveLocalHistory,
  clearLocalHistory
} from "../frontend/src/services/localHistory";
import { validateOpenPlateName } from "../src/engine";
import { SessionPlateRecord } from "../frontend/src/types/plate";

describe("Phase 2 Tasks 2.6 - 2.9: Editable Filenames, Local History Persistence, Search & Clear", () => {
    // Mock localStorage for node environment testing
    let store: Record<string, string> = {};

    beforeEach(() => {
        store = {};
        const localStorageMock = {
            getItem: (key: string) => store[key] || null,
            setItem: (key: string, val: string) => { store[key] = String(val); },
            removeItem: (key: string) => { delete store[key]; },
            clear: () => { store = {}; }
        };
        Object.defineProperty(global, "window", {
            value: { localStorage: localStorageMock },
            writable: true
        });
    });

    describe("Task 2.6: Editable Generated Filename & Canonical Validation", () => {
        test("user-edited filename can be validated and recognized as valid or invalid standard name", () => {
            const canonicalProposed = "gogl_chrm_pswd_usen_2026_10_23.csv";
            expect(validateOpenPlateName(canonicalProposed).isValid).toBe(true);

            // User edits filename to another valid standard name
            const editedValid = "gogl_chrm_pswd_bckp_usen_2026_10_23.csv";
            const val1 = validateOpenPlateName(editedValid);
            expect(val1.isValid).toBe(true);

            // User edits filename into a custom, non-canonical format
            const editedNonCanonical = "My Custom Export Passwords.csv";
            const val2 = validateOpenPlateName(editedNonCanonical);
            expect(val2.isValid).toBe(false);
            expect(val2.errors.length).toBeGreaterThan(0);
        });
    });

    describe("Task 2.7: Local History Persistence", () => {
        test("persists and safely loads history across reloads", () => {
            const sampleRecords: SessionPlateRecord[] = [
                {
                    id: "rec-1",
                    rawName: "chrome passwords.csv",
                    generatedName: "chrm_pswd_usen_2026_10_23.csv",
                    createdAt: "2026-10-23T10:00:00.000Z"
                },
                {
                    id: "rec-2",
                    rawName: "statement.pdf",
                    generatedName: "sttm_usen_2026_10_23.pdf",
                    createdAt: "2026-10-23T10:05:00.000Z"
                }
            ];

            saveLocalHistory(sampleRecords);
            const loaded = loadLocalHistory();

            expect(loaded).toHaveLength(2);
            expect(loaded[0].id).toBe("rec-1");
            expect(loaded[1].id).toBe("rec-2");
        });

        test("gracefully handles corrupt or non-array localStorage data", () => {
            store["openplate_recent_records_v1"] = "not-json-content";
            expect(loadLocalHistory()).toEqual([]);

            store["openplate_recent_records_v1"] = JSON.stringify({ invalid: "shape" });
            expect(loadLocalHistory()).toEqual([]);
        });
    });

    describe("Task 2.8: History Search & Clear Controls", () => {
        test("filters records matching search query against generated or raw name", () => {
            const records: SessionPlateRecord[] = [
                {
                    id: "1",
                    rawName: "train ticket.pdf",
                    generatedName: "trn_tckt_usen_2026_10_23.pdf",
                    createdAt: "2026-10-23T10:00:00.000Z"
                },
                {
                    id: "2",
                    rawName: "flight invoice.pdf",
                    generatedName: "flgt_invc_usen_2026_10_23.pdf",
                    createdAt: "2026-10-23T10:05:00.000Z"
                }
            ];

            // Search by generated token
            const filterByToken = (q: string) => records.filter(
                r => r.generatedName.toLowerCase().includes(q) || r.rawName.toLowerCase().includes(q)
            );

            expect(filterByToken("ticket")).toHaveLength(1);
            expect(filterByToken("ticket")[0].id).toBe("1");

            expect(filterByToken("flgt")).toHaveLength(1);
            expect(filterByToken("flgt")[0].id).toBe("2");

            expect(filterByToken("pdf")).toHaveLength(2);
            expect(filterByToken("nonexistent")).toHaveLength(0);
        });

        test("clear removes local history without affecting other keys", () => {
            store["other_user_preference"] = "dark";
            saveLocalHistory([
                {
                    id: "1",
                    rawName: "a.txt",
                    generatedName: "a_usen_2026_10_23.txt",
                    createdAt: "2026-10-23T10:00:00.000Z"
                }
            ]);

            expect(loadLocalHistory()).toHaveLength(1);
            clearLocalHistory();
            expect(loadLocalHistory()).toHaveLength(0);
            expect(store["other_user_preference"]).toBe("dark");
        });
    });
});
