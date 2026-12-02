import { describe, expect, it, vi } from "vitest";
import {
    retainGradeAttempt,
    readGradeAttempt,
    writeGradeAttempt,
    removeGradeAttempt,
    gradeAttemptKey,
    parseGradeRecovery,
    selectGradeRecovery,
    reconcileGradeReceipts,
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

describe("server grade recovery", () => {
    const receipt = {
        id: attempt.operationId,
        grade: 0,
        expected_revision: 2,
        reason: "Corrección",
        state: "pending",
        result_revision: null,
        acknowledged: false,
        can_manage: true,
        can_confirm: true,
    };

    it("reconstructs the exact server attempt without browser storage", () => {
        expect(parseGradeRecovery(receipt)).toEqual({
            attempt: { ...attempt, fallbackParticipants: [] },
            state: "pending",
            resultRevision: null,
            acknowledged: false,
            canManage: true,
            canConfirm: true,
        });
    });

    it("distinguishes an unacknowledged confirmation and a foreign owner", () => {
        const result = parseGradeRecovery({
            ...receipt,
            state: "confirmed",
            result_revision: 3,
            can_manage: true,
            can_confirm: false,
        });
        expect(result.state).toBe("confirmed");
        expect(result.resultRevision).toBe(3);
        expect(result.acknowledged).toBe(false);
        expect(result.canManage).toBe(true);
        expect(result.canConfirm).toBe(false);
        expect(
            parseGradeRecovery({
                ...receipt,
                state: "confirmed",
                result_revision: 3,
                acknowledged: true,
            }).acknowledged,
        ).toBe(true);
    });

    it("prioritizes an unseen legacy confirmation but preserves a different pending server draft", () => {
        const pending = parseGradeRecovery(receipt);
        const legacy = parseGradeRecovery({
            ...receipt,
            id: "a3000000-0000-4000-8000-000000000063",
            state: "confirmed",
            result_revision: 1,
        });
        expect(selectGradeRecovery(pending, legacy)).toEqual(legacy);
        expect(selectGradeRecovery(legacy, pending)).toEqual(legacy);
        expect(
            selectGradeRecovery(pending, { ...legacy, acknowledged: true }),
        ).toEqual(pending);
        expect(
            selectGradeRecovery(pending, {
                ...legacy,
                state: "abandoned",
                resultRevision: null,
            }),
        ).toEqual(pending);
    });

    it("uses the newer reconciliation even if the same UUID was acknowledged after discovery", () => {
        const snapshot = parseGradeRecovery({
            ...receipt,
            state: "confirmed",
            result_revision: 3,
        });
        const latest = parseGradeRecovery({
            ...receipt,
            state: "confirmed",
            result_revision: 3,
            acknowledged: true,
        });
        expect(selectGradeRecovery(snapshot, latest)).toEqual(latest);
        const pending = parseGradeRecovery(receipt);
        const abandoned = parseGradeRecovery({
            ...receipt,
            state: "abandoned",
        });
        expect(selectGradeRecovery(pending, abandoned)).toEqual(abandoned);
    });

    it("isolates failed reconciliations and keeps each original local receipt", async () => {
        const local = {
            bad: attempt,
            good: {
                ...attempt,
                operationId: "abcdefab-1234-1234-1234-123456789abc",
            },
        };
        const snapshot = parseGradeRecovery(receipt);
        const newer = parseGradeRecovery({
            ...receipt,
            id: local.good.operationId,
            state: "confirmed",
            result_revision: 3,
            acknowledged: true,
        });
        const original = structuredClone(local);
        const result = await reconcileGradeReceipts(
            local,
            { bad: snapshot, good: { ...newer, acknowledged: false } },
            async (key) => {
                if (key === "bad") throw new Error("operation mismatch");
                return newer;
            },
        );
        expect(result.failed).toEqual({ bad: true });
        expect(result.recoveries.bad).toBeUndefined();
        expect(result.recoveries.good).toEqual(newer);
        expect(local).toEqual(original);
    });

    it("rejects inconsistent and malformed receipts rather than presenting success", () => {
        for (const value of [
            null,
            {},
            { ...receipt, grade: 21 },
            { ...receipt, id: "invalid" },
            { ...receipt, state: "confirmed" },
            { ...receipt, acknowledged: true },
            { ...receipt, state: "abandoned", result_revision: 1 },
            { ...receipt, can_manage: undefined },
            { ...receipt, can_confirm: undefined },
        ]) {
            expect(() => parseGradeRecovery(value)).toThrow();
        }
    });
});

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
