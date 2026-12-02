"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
    pointErrorOutcome,
    pointOutcome,
} from "@/components/teacher/points/point-receipt";

export async function checkPointReceipt(
    course: string,
    period: string,
    authorizationId: number,
    attempt: { id: string; points: number; reason: string },
) {
    const supabase = await createClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user)
        throw new Error("No se pudo verificar la sesión");
    const { data: student, error } = await supabase
        .from("authorized_students")
        .select(
            "id, courses!inner(public_id, teacher_id, academic_periods!inner(public_id))",
        )
        .eq("id", authorizationId)
        .eq("status", "active")
        .eq("courses.public_id", course)
        .eq("courses.teacher_id", userData.user.id)
        .eq("courses.academic_periods.public_id", period)
        .maybeSingle();
    if (error || !student)
        throw new Error("No se pudo verificar el contexto autorizado");
    const { data: rows, error: historyError } = await supabase
        .from("point_transactions")
        .select("public_id, created_by, points, reason, is_voided")
        .eq("authorized_student_id", authorizationId)
        .eq("public_id", attempt.id);
    if (historyError) throw new Error("No se pudo consultar el historial");

    return pointOutcome(attempt, userData.user.id, rows);
}

export async function coordinatePointAttempt(
    course: string,
    period: string,
    authorizationId: number,
    operation: "discover" | "prepare" | "confirm" | "abandon",
    attempt?: { id: string; points: number; reason: string },
): Promise<{
    id: string;
    points: number;
    reason: string;
    state: string;
} | null> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("coordinate_point_attempt", {
        target_authorization_id: authorizationId,
        target_course: course,
        target_period: period,
        operation,
        attempt_id: attempt?.id ?? null,
        attempt_points: attempt?.points ?? null,
        attempt_reason: attempt?.reason ?? null,
    });
    if (error) throw new Error("No se pudo coordinar el intento");
    return data;
}

export async function voidPointTransaction(formData: FormData) {
    const transactionId = Number(formData.get("transaction_id"));
    const course = String(formData.get("course") ?? "").trim();
    const period = String(formData.get("period") ?? "").trim();
    const reason = String(formData.get("void_reason") ?? "").trim();
    const params = new URLSearchParams();
    if (period) params.set("period", period);
    if (course) params.set("course", course);
    const path = `/teacher/points${params.size ? `?${params.toString()}` : ""}`;
    if (
        !Number.isSafeInteger(transactionId) ||
        transactionId <= 0 ||
        !course ||
        !period ||
        !reason
    )
        redirect(`${path}${params.size ? "&" : "?"}error=transaction`);
    const supabase = await createClient();
    const { data: voided, error } = await supabase.rpc(
        "void_point_transaction_in_context",
        {
            target_transaction_id: transactionId,
            target_course: course,
            target_period: period,
            void_reason_input: reason,
        },
    );
    if (error) redirect(`${path}&error=${pointErrorOutcome(error)}`);
    if (!voided) {
        console.error("Point void failed", { error, transactionId, voided });
        redirect(`${path}${params.size ? "&" : "?"}error=transaction`);
    }
    revalidatePath("/teacher/points");
    revalidatePath("/student");
    redirect(`${path}${params.size ? "&" : "?"}refresh=1`);
}

export async function registerPointTransaction(formData: FormData) {
    const course = String(formData.get("course") ?? "").trim();
    const period = String(formData.get("period") ?? "").trim();
    const authorizationId = Number(formData.get("authorized_student_id"));
    const points = Number(formData.get("points"));
    const reason = String(formData.get("reason") ?? "").trim();
    const transactionPublicId = String(
        formData.get("transaction_public_id") ?? "",
    ).trim();

    const params = new URLSearchParams();
    if (period) params.set("period", period);
    if (course) params.set("course", course);
    const path = `/teacher/points${params.size ? `?${params.toString()}` : ""}`;

    if (
        !course ||
        !period ||
        !Number.isSafeInteger(authorizationId) ||
        authorizationId <= 0 ||
        !Number.isInteger(points) ||
        points === 0 ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            transactionPublicId,
        )
    ) {
        redirect(`${path}${params.size ? "&" : "?"}error=transaction`);
    }

    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) redirect("/login");

    const { data: registered, error } = await supabase.rpc(
        "coordinate_point_attempt",
        {
            target_authorization_id: authorizationId,
            target_course: course,
            target_period: period,
            operation: "confirm",
            attempt_id: transactionPublicId,
            attempt_points: points,
            attempt_reason: reason || null,
        },
    );
    if (error) redirect(`${path}&error=${pointErrorOutcome(error)}`);
    if (
        !registered ||
        registered.state !== "confirmed" ||
        registered.points !== points ||
        registered.reason !== reason
    ) {
        console.error("Point registration failed", {
            error,
            authorizationId,
            registered,
        });
        redirect(`${path}${params.size ? "&" : "?"}error=transaction`);
    }

    revalidatePath("/teacher/points");
    revalidatePath("/student");
    redirect(`${path}${params.size ? "&" : "?"}refresh=1`);
}
