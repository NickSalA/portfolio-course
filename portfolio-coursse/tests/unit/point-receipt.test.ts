import { expect, it } from "vitest";
import {
    pointErrorOutcome,
    pointOutcome,
    readPointReceipt,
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
