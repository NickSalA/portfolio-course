import { describe, expect, it, vi } from "vitest";
import { retainGradeAttempt } from "../../lib/teacher/grade-attempt";

describe("grade save attempts", () => {
    it("retains the original identity and payload after refreshed data changes", () => {
        const createId = vi.fn().mockReturnValueOnce("first").mockReturnValueOnce("second");
        const original = retainGradeAttempt(undefined, {
            value: "15", revision: 0, reason: "", fallbackParticipants: ["Ana"],
        }, createId);
        const retry = retainGradeAttempt(original, {
            value: "17", revision: 2, reason: "new", fallbackParticipants: ["Luis"],
        }, createId);
        expect(retry).toEqual(original);
        expect(createId).toHaveBeenCalledTimes(1);
        const next = retainGradeAttempt(undefined, {
            value: "17", revision: 2, reason: "new", fallbackParticipants: ["Luis"],
        }, createId);
        expect(next.operationId).toBe("second");
    });
});
