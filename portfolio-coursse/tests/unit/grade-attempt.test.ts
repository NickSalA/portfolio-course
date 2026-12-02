import { describe, expect, it, vi } from "vitest";
import {
    retainGradeAttempt,
    readGradeAttempt,
    writeGradeAttempt,
    removeGradeAttempt,
    gradeAttemptKey,
} from "../../lib/teacher/grade-attempt";

function memoryStorage() {
    const entries = new Map<string, string>();
    return {
        getItem: (key: string) => entries.get(key) ?? null,
        setItem: (key: string, value: string) => {
            entries.set(key, value);
        },
        removeItem: (key: string) => {
            entries.delete(key);
        },
    };
}

const context = {
    userId: "teacher-a",
    periodId: 1,
    courseId: 2,
    groupId: 3,
    evaluationId: 4,
};
const attempt = {
    operationId: "12345678-1234-1234-1234-123456789abc",
    value: "0",
    revision: 2,
    reason: "Corrección",
    fallbackParticipants: ["Ana"],
};

describe("grade save attempts", () => {
    it("recovers the exact attempt after a remount and preserves its identity on retry", () => {
        const storage = memoryStorage();
        writeGradeAttempt(storage, context, attempt);
        const recovered = readGradeAttempt(storage, { ...context });
        const createId = vi.fn();
        expect(
            retainGradeAttempt(
                recovered,
                { ...attempt, value: "19" },
                createId,
            ),
        ).toEqual(attempt);
        expect(createId).not.toHaveBeenCalled();
        removeGradeAttempt(storage, context, attempt.operationId);
        expect(readGradeAttempt(storage, context)).toBeUndefined();
    });

    it("isolates users and every academic context", () => {
        const storage = memoryStorage();
        writeGradeAttempt(storage, context, attempt);
        for (const other of [
            { ...context, userId: "teacher-b" },
            { ...context, periodId: 9 },
            { ...context, courseId: 9 },
            { ...context, groupId: 9 },
            { ...context, evaluationId: 9 },
        ]) {
            expect(readGradeAttempt(storage, other)).toBeUndefined();
            removeGradeAttempt(storage, other, attempt.operationId);
        }
        expect(readGradeAttempt(storage, context)).toEqual(attempt);
    });

    it("does not let a late response remove a newer attempt", () => {
        const storage = memoryStorage();
        const newer = {
            ...attempt,
            operationId: "abcdefab-1234-1234-1234-123456789abc",
        };
        writeGradeAttempt(storage, context, newer);
        expect(() =>
            removeGradeAttempt(storage, context, attempt.operationId),
        ).toThrow();
        expect(readGradeAttempt(storage, context)).toEqual(newer);
    });

    it("fails closed on corrupted or inaccessible storage", () => {
        const storage = memoryStorage();
        storage.setItem(gradeAttemptKey(context), "not json");
        expect(() => readGradeAttempt(storage, context)).toThrow();
        expect(() =>
            removeGradeAttempt(storage, context, attempt.operationId),
        ).toThrow();
        storage.setItem(
            gradeAttemptKey(context),
            JSON.stringify({ ...attempt, revision: -1 }),
        );
        expect(() => readGradeAttempt(storage, context)).toThrow();
        const unavailable = {
            getItem: () => {
                throw new Error("denied");
            },
            setItem: () => {
                throw new Error("denied");
            },
            removeItem: () => {
                throw new Error("denied");
            },
        };
        expect(() => readGradeAttempt(unavailable, context)).toThrow();
        expect(() =>
            writeGradeAttempt(unavailable, context, attempt),
        ).toThrow();
    });
    it("retains the original identity and payload after refreshed data changes", () => {
        const createId = vi
            .fn()
            .mockReturnValueOnce("first")
            .mockReturnValueOnce("second");
        const original = retainGradeAttempt(
            undefined,
            {
                value: "15",
                revision: 0,
                reason: "",
                fallbackParticipants: ["Ana"],
            },
            createId,
        );
        const retry = retainGradeAttempt(
            original,
            {
                value: "17",
                revision: 2,
                reason: "new",
                fallbackParticipants: ["Luis"],
            },
            createId,
        );
        expect(retry).toEqual(original);
        expect(createId).toHaveBeenCalledTimes(1);
        const next = retainGradeAttempt(
            undefined,
            {
                value: "17",
                revision: 2,
                reason: "new",
                fallbackParticipants: ["Luis"],
            },
            createId,
        );
        expect(next.operationId).toBe("second");
    });
});
