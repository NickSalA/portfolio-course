import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, rpc, revalidatePath } = vi.hoisted(() => ({
    createClient: vi.fn(),
    rpc: vi.fn(),
    revalidatePath: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock(
    "@/lib/teacher/grade-matrix",
    () => import("../../lib/teacher/grade-matrix"),
);
vi.mock(
    "@/lib/teacher/grade-attempt",
    () => import("../../lib/teacher/grade-attempt"),
);
import {
    coordinateGradeAction,
    discoverCourseGradesAction,
} from "../../app/teacher/grades/actions";

const receipt = {
    id: "a3000000-0000-4000-8000-000000000060",
    grade: 15,
    expected_revision: 1,
    reason: "Corrección",
    state: "pending",
    result_revision: null,
    acknowledged: false,
    can_manage: true,
    can_confirm: true,
};
function form(operation: string) {
    const f = new FormData();
    for (const [key, value] of Object.entries({
        operation,
        course_id: "1",
        evaluation_id: "2",
        group_id: "3",
        operation_id: receipt.id,
        grade: "15",
        revision: "1",
        reason: "Corrección",
    }))
        f.set(key, value);
    return f;
}
beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockResolvedValue({ rpc });
});

describe("grade recovery action", () => {
    it("discovers all unresolved cells with one authorized course RPC", async () => {
        rpc.mockResolvedValue({
            data: [{ ...receipt, group_id: 3, evaluation_id: 2 }],
            error: null,
        });
        expect(await discoverCourseGradesAction(1)).toMatchObject({
            recoveries: { "3-2": { state: "pending" } },
        });
        expect(rpc).toHaveBeenCalledOnce();
        expect(rpc).toHaveBeenCalledWith("discover_course_grade_attempts", {
            target_course_id: 1,
        });
    });
    it("rejects malformed or duplicate batch entries", async () => {
        const row = { ...receipt, group_id: 3, evaluation_id: 2 };
        rpc.mockResolvedValue({ data: [row, row], error: null });
        expect(await discoverCourseGradesAction(1)).toHaveProperty("error");
    });
    it("discovers a receipt without local payload", async () => {
        rpc.mockResolvedValue({ data: receipt, error: null });
        const f = form("discover");
        f.delete("grade");
        f.delete("revision");
        f.delete("operation_id");
        expect(await coordinateGradeAction(f)).toMatchObject({
            recovery: {
                state: "pending",
                attempt: { operationId: receipt.id },
            },
        });
        expect(rpc).toHaveBeenCalledWith("coordinate_grade_attempt", {
            target_course_id: 1,
            target_evaluation_id: 2,
            target_group_id: 3,
            operation: "discover",
        });
    });
    it.each(["prepare", "confirm", "abandon", "acknowledge"])(
        "sends the original payload for %s",
        async (operation) => {
            rpc.mockResolvedValue({ data: receipt, error: null });
            await coordinateGradeAction(form(operation));
            expect(rpc).toHaveBeenCalledWith(
                "coordinate_grade_attempt",
                expect.objectContaining({
                    operation,
                    attempt_id: receipt.id,
                    attempt_grade: 15,
                    attempt_revision: 1,
                    attempt_reason: "Corrección",
                }),
            );
        },
    );
    it("does not present RPC errors or malformed data as confirmation", async () => {
        rpc.mockResolvedValueOnce({
            data: null,
            error: { message: "group_grade_conflict" },
        });
        expect(await coordinateGradeAction(form("confirm"))).toMatchObject({
            conflict: true,
        });
        rpc.mockResolvedValueOnce({
            data: { ...receipt, state: "confirmed" },
            error: null,
        });
        expect(await coordinateGradeAction(form("confirm"))).toHaveProperty(
            "error",
        );
    });
    it("acknowledges only after a valid server confirmation", async () => {
        const confirmed = {
            ...receipt,
            state: "confirmed",
            result_revision: 2,
        };
        rpc.mockResolvedValueOnce({ data: confirmed, error: null });
        rpc.mockResolvedValueOnce({
            data: { ...confirmed, acknowledged: true },
            error: null,
        });
        expect(await coordinateGradeAction(form("confirm"))).toMatchObject({
            recovery: { state: "confirmed", acknowledged: true },
        });
        expect(rpc).toHaveBeenNthCalledWith(
            2,
            "coordinate_grade_attempt",
            expect.objectContaining({
                operation: "acknowledge",
                attempt_id: receipt.id,
                attempt_grade: 15,
                attempt_revision: 1,
            }),
        );
    });
    it("preserves an error when automatic acknowledgement fails", async () => {
        rpc.mockResolvedValueOnce({
            data: { ...receipt, state: "confirmed", result_revision: 2 },
            error: null,
        });
        rpc.mockResolvedValueOnce({
            data: null,
            error: { message: "network error" },
        });
        expect(await coordinateGradeAction(form("confirm"))).toHaveProperty(
            "error",
        );
    });
    it("rejects invalid payload before contacting the server", async () => {
        const f = form("confirm");
        f.set("grade", "100");
        expect(await coordinateGradeAction(f)).toHaveProperty("error");
        expect(rpc).not.toHaveBeenCalled();
    });
});
