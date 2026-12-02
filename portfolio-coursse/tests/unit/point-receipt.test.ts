import { expect, it, vi } from "vitest";
import {
    clearAcknowledgedPointReceipts,
    clearMatchingPointReceipt,
    pointErrorOutcome,
    pointOutcome,
    readPointReceipt,
    restoreConfirmedPoint,
    samePointAttempt,
} from "../../components/teacher/points/point-receipt";

const context = "point-pending:teacher:period:course:1";
const attempt = {
    id: "a2000000-0000-4000-8000-000000000001",
    points: 2,
    reason: "",
};
const exported = JSON.stringify({ context, ...attempt });
const row = {
    public_id: attempt.id,
    created_by: "teacher",
    points: 2,
    reason: null,
    is_voided: false,
};

it("recovers exactly the original RPC inputs without browser storage", () => {
    const recovered = readPointReceipt(exported, context);
    expect(recovered).toEqual(attempt);
    expect(pointOutcome(recovered, "teacher", [])).toBe("unknown");
    expect(pointOutcome(recovered, "teacher", [row])).toBe("confirmed");
    expect(
        pointOutcome(recovered, "teacher", [{ ...row, is_voided: true }]),
    ).toBe("voided");
});
it("preserves a recovered reason outside the current list", () => {
    const original = { ...attempt, reason: "Motivo histórico" };
    expect(
        readPointReceipt(JSON.stringify({ context, ...original }), context),
    ).toEqual(original);
    expect(
        pointOutcome(original, "teacher", [
            { ...row, reason: original.reason },
        ]),
    ).toBe("confirmed");
});

it("distinguishes database rejections from transport uncertainty", () => {
    expect(pointErrorOutcome({ code: "23505" })).toBe("transaction");
    expect(pointErrorOutcome({ code: "P0001" })).toBe("transaction");
    expect(pointErrorOutcome({ code: "57014" })).toBe("uncertain");
    expect(pointErrorOutcome({})).toBe("uncertain");
});

it("does not treat different local and server attempts as interchangeable", () => {
    expect(samePointAttempt(attempt, { ...attempt })).toBe(true);
    expect(samePointAttempt(attempt, { ...attempt, id: "different" })).toBe(
        false,
    );
    expect(samePointAttempt(attempt, { ...attempt, points: 3 })).toBe(false);
    expect(samePointAttempt(attempt, { ...attempt, reason: "other" })).toBe(
        false,
    );
});

it("handles storage failures without changing the acknowledged server result", () => {
    const storage = {
        getItem: vi.fn(() => {
            throw new Error("denied");
        }),
        removeItem: vi.fn(),
    } as unknown as Storage;
    expect(clearMatchingPointReceipt(storage, context, attempt)).toBe(false);
    expect(storage.removeItem).not.toHaveBeenCalled();
    const other = {
        getItem: () => JSON.stringify({ ...attempt, id: "other" }),
        removeItem: vi.fn(),
    } as unknown as Storage;
    expect(clearMatchingPointReceipt(other, context, attempt)).toBe(true);
    expect(other.removeItem).not.toHaveBeenCalled();
});

it("clears matching acknowledged receipts in both storages, preserving different attempts", () => {
    const local = {
        getItem: vi.fn(() => JSON.stringify(attempt)),
        removeItem: vi.fn(),
    } as unknown as Storage;
    const session = {
        getItem: vi.fn(() => JSON.stringify(attempt)),
        removeItem: vi.fn(),
    } as unknown as Storage;
    expect(
        clearAcknowledgedPointReceipts(
            [() => local, () => session],
            context,
            attempt,
        ),
    ).toBe(true);
    expect(local.removeItem).toHaveBeenCalledWith(context);
    expect(session.removeItem).toHaveBeenCalledWith(context);

    vi.mocked(session.getItem).mockReturnValue(
        JSON.stringify({ ...attempt, id: "other" }),
    );
    vi.mocked(session.removeItem).mockClear();
    expect(
        clearAcknowledgedPointReceipts(
            [() => local, () => session],
            context,
            attempt,
        ),
    ).toBe(true);
    expect(session.removeItem).not.toHaveBeenCalled();
});

it("attempts both storage cleanups even when one is inaccessible", () => {
    const session = {
        getItem: () => JSON.stringify(attempt),
        removeItem: vi.fn(),
    } as unknown as Storage;
    expect(
        clearAcknowledgedPointReceipts(
            [
                () => {
                    throw new Error("denied");
                },
                () => session,
            ],
            context,
            attempt,
        ),
    ).toBe(false);
    expect(session.removeItem).toHaveBeenCalledWith(context);
});

it("blocks the form if restoring a confirmed movement fails", async () => {
    const block = vi.fn();
    const failure = new Error("history unavailable");
    await expect(
        restoreConfirmedPoint(async () => {
            throw failure;
        }, block),
    ).rejects.toBe(failure);
    expect(block).toHaveBeenCalledOnce();
    block.mockClear();
    await restoreConfirmedPoint(async () => {}, block);
    expect(block).not.toHaveBeenCalled();
});

it("does not infer success from similar movements or conflicting UUIDs", () => {
    expect(
        pointOutcome(attempt, "teacher", [{ ...row, public_id: "other" }]),
    ).toBe("unknown");
    expect(pointOutcome(attempt, "teacher", [{ ...row, points: 3 }])).toBe(
        "conflict",
    );
    expect(pointOutcome(attempt, "other", [row])).toBe("conflict");
    expect(() => readPointReceipt(exported, context + "2")).toThrow();
    expect(() => readPointReceipt("{}", context)).toThrow();
});
