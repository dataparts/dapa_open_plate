import {
  generateLocalPlate,
  decodeLocalPlate,
  validateLocalPlate
} from "../frontend/src/services/api";

describe("Phase 2 Task 2.13: Offline Naming & Zero-Network Operations", () => {
    test("generation runs purely offline without invoking fetch", () => {
        const fetchSpy = jest.fn();
        Object.defineProperty(global, "fetch", {
            value: fetchSpy,
            writable: true
        });

        const date = new Date(2026, 9, 23);
        const { generatedName, trace } = generateLocalPlate("google chrome passwords.csv", { date });

        expect(generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
        expect(trace.steps.length).toBeGreaterThanOrEqual(4);
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    test("decoding runs purely offline without invoking fetch", () => {
        const fetchSpy = jest.fn();
        Object.defineProperty(global, "fetch", {
            value: fetchSpy,
            writable: true
        });

        const decoded = decodeLocalPlate("train_ticket_usen_2026_11_24.pdf");
        expect(decoded).not.toBeNull();
        expect(decoded?.description).toBe("train_ticket");
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    test("validation runs purely offline without invoking fetch", () => {
        const fetchSpy = jest.fn();
        Object.defineProperty(global, "fetch", {
            value: fetchSpy,
            writable: true
        });

        const validation = validateLocalPlate("train_ticket_usen_2026_11_24.pdf");
        expect(validation.isValid).toBe(true);
        expect(fetchSpy).not.toHaveBeenCalled();
    });
});
