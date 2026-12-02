import { beforeEach, expect, it, vi } from "vitest";

const { createClient, rpc } = vi.hoisted(() => ({
    createClient: vi.fn(),
    rpc: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock(
    "@/components/teacher/points/point-receipt",
    () => import("../../components/teacher/points/point-receipt"),
);

import { coordinatePointAttempt } from "../../app/teacher/points/actions";

const attempt = {
    id: "a2000000-0000-4000-8000-000000000061",
    points: 2,
    reason: "Actividad",
};

beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockResolvedValue({ rpc });
});

it("discovers a confirmed unacknowledged attempt without a receipt", async () => {
    const result = { ...attempt, state: "confirmed", acknowledged: false };
    rpc.mockResolvedValue({ data: result, error: null });
    await expect(
        coordinatePointAttempt("course", "period", 1, "discover"),
    ).resolves.toEqual(result);
    expect(rpc).toHaveBeenCalledWith("coordinate_point_attempt", {
        target_authorization_id: 1,
        target_course: "course",
        target_period: "period",
        operation: "discover",
        attempt_id: null,
        attempt_points: null,
        attempt_reason: null,
    });
});

it("acknowledges the exact attempt and propagates RPC failure", async () => {
    rpc.mockResolvedValueOnce({
        data: { ...attempt, state: "confirmed", acknowledged: true },
        error: null,
    });
    await expect(
        coordinatePointAttempt("course", "period", 1, "acknowledge", attempt),
    ).resolves.toMatchObject({ id: attempt.id, acknowledged: true });
    expect(rpc).toHaveBeenCalledWith(
        "coordinate_point_attempt",
        expect.objectContaining({
            operation: "acknowledge",
            attempt_id: attempt.id,
            attempt_points: 2,
            attempt_reason: "Actividad",
        }),
    );
    rpc.mockResolvedValueOnce({ data: null, error: { code: "42501" } });
    await expect(
        coordinatePointAttempt("course", "period", 1, "acknowledge", attempt),
    ).rejects.toThrow();
});
