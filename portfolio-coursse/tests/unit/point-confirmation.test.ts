import { beforeEach, expect, it, vi } from "vitest";

const { createClient, revalidatePath, rpc, getUser } = vi.hoisted(() => ({
    createClient: vi.fn(),
    revalidatePath: vi.fn(),
    rpc: vi.fn(),
    getUser: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock(
    "@/components/teacher/points/point-receipt",
    () => import("../../components/teacher/points/point-receipt"),
);

import { registerPointTransaction } from "../../app/teacher/points/actions";

const id = "a2000000-0000-4000-8000-000000000001";
function form() {
    const data = new FormData();
    data.set("course", "course");
    data.set("period", "period");
    data.set("authorized_student_id", "1");
    data.set("transaction_public_id", id);
    data.set("points", "2");
    data.set("reason", "Actividad");
    return data;
}

beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockResolvedValue({ auth: { getUser }, rpc });
    getUser.mockResolvedValue({
        data: { user: { id: "teacher" } },
        error: null,
    });
});

it("only confirms the matching server result and refreshes both views", async () => {
    rpc.mockResolvedValue({
        data: { id, state: "confirmed", points: 2, reason: "Actividad" },
        error: null,
    });
    await expect(registerPointTransaction(form())).resolves.toBe("confirmed");
    expect(rpc).toHaveBeenCalledWith(
        "coordinate_point_attempt",
        expect.objectContaining({
            operation: "confirm",
            attempt_id: id,
            target_authorization_id: 1,
        }),
    );
    expect(revalidatePath).toHaveBeenCalledTimes(2);
});

it.each([
    [{ code: "23505" }, "transaction"],
    [{ code: "57014" }, "uncertain"],
    [{}, "uncertain"],
])(
    "returns the RPC failure without redirecting: %o",
    async (error, expected) => {
        rpc.mockResolvedValue({ data: null, error });
        await expect(registerPointTransaction(form())).resolves.toBe(expected);
        expect(revalidatePath).not.toHaveBeenCalled();
    },
);

it("does not claim success for a mismatched confirmation", async () => {
    rpc.mockResolvedValue({
        data: {
            id: "other",
            state: "confirmed",
            points: 2,
            reason: "Actividad",
        },
        error: null,
    });
    await expect(registerPointTransaction(form())).resolves.toBe("uncertain");
    expect(revalidatePath).not.toHaveBeenCalled();
});

it("propagates a transport exception so the client can report uncertainty", async () => {
    rpc.mockRejectedValue(new Error("network disconnected"));
    await expect(registerPointTransaction(form())).rejects.toThrow(
        "network disconnected",
    );
    expect(revalidatePath).not.toHaveBeenCalled();
});

it("does not send an invalid attempt", async () => {
    const data = form();
    data.set("points", "0");
    await expect(registerPointTransaction(data)).resolves.toBe("transaction");
    expect(rpc).not.toHaveBeenCalled();
});
