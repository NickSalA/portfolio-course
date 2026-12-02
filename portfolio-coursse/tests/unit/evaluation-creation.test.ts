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
import { addEvaluationAction } from "../../app/teacher/grades/actions";

function form(performedAt?: string) {
    const data = new FormData();
    data.set("course_public_id", "a3000000-0000-4000-8000-000000000060");
    data.set("name", " Examen ");
    if (performedAt !== undefined) data.set("performed_at", performedAt);
    return data;
}

beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockResolvedValue({ rpc });
    rpc.mockResolvedValue({ error: null });
});

describe("evaluation creation", () => {
    it("uses the server clock by default", async () => {
        expect(await addEvaluationAction(form())).toEqual({ success: true });
        expect(rpc).toHaveBeenCalledWith("create_dated_evaluation", {
            course_public_id: "a3000000-0000-4000-8000-000000000060",
            evaluation_name: "Examen",
            activity_at: null,
        });
        expect(revalidatePath).toHaveBeenCalledWith("/teacher/grades");
    });
    it("preserves the explicit historical instant", async () => {
        await addEvaluationAction(form("2020-01-02T03:04:00.000Z"));
        expect(rpc).toHaveBeenCalledWith(
            "create_dated_evaluation",
            expect.objectContaining({
                activity_at: "2020-01-02T03:04:00.000Z",
            }),
        );
    });
    it.each(["2020-01-02", "not a date"])(
        "rejects imprecise or invalid time %s",
        async (value) => {
            expect(await addEvaluationAction(form(value))).toHaveProperty(
                "error",
            );
            expect(rpc).not.toHaveBeenCalled();
        },
    );
    it("reports database validation and does not revalidate on failure", async () => {
        rpc.mockResolvedValue({ error: { code: "22023" } });
        expect(await addEvaluationAction(form())).toHaveProperty("error");
        expect(revalidatePath).not.toHaveBeenCalled();
    });
});
