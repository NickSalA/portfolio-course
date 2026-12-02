"use server";

import { revalidatePath } from "next/cache";
import { validateGradeInput } from "@/lib/teacher/grade-matrix";
import { parseGradeRecovery } from "@/lib/teacher/grade-attempt";
import { createClient } from "@/lib/supabase/server";

export async function addEvaluationAction(formData: FormData) {
    const coursePublicId = String(
        formData.get("course_public_id") ?? "",
    ).trim();
    const name = String(formData.get("name") ?? "").trim();
    const performedAt = String(formData.get("performed_at") ?? "").trim();

    if (!coursePublicId || !name) {
        return { error: "Datos incompletos" };
    }

    if (
        performedAt &&
        (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(performedAt) ||
            Number.isNaN(Date.parse(performedAt)))
    ) {
        return {
            error: "Indica una fecha y hora válidas para la actividad anterior",
        };
    }

    const supabase = await createClient();
    const { error: insertError } = await supabase.rpc(
        "create_dated_evaluation",
        {
            course_public_id: coursePublicId,
            evaluation_name: name,
            activity_at: performedAt || null,
        },
    );

    if (insertError) {
        if (insertError.code === "23505") {
            return { error: "Ya existe una evaluación con ese nombre" };
        }
        if (insertError.code === "22023") {
            return { error: "La fecha y hora deben ser válidas y no futuras" };
        }
        return {
            error: "No se pudo crear la evaluación; comprueba tus permisos",
        };
    }

    revalidatePath("/teacher/grades");
    return { success: true };
}

export async function setEvaluationOccurrenceAction(formData: FormData) {
    const evaluationId = Number(formData.get("evaluation_id"));
    const courseId = Number(formData.get("course_id"));
    const performedAt = String(formData.get("performed_at") ?? "");
    const date = new Date(performedAt);

    if (
        !Number.isSafeInteger(evaluationId) ||
        evaluationId <= 0 ||
        !Number.isSafeInteger(courseId) ||
        courseId <= 0 ||
        !performedAt ||
        Number.isNaN(date.getTime())
    ) {
        return { error: "Fecha o evaluación inválida" };
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("set_activity_performed_at", {
        target_course_id: courseId,
        target_evaluation_id: evaluationId,
        activity_at: date.toISOString(),
    });
    if (error) {
        return {
            error: "No se pudo establecer la fecha. Debe ser pasada o actual y solo puede establecerse una vez; comprueba también tus permisos.",
        };
    }

    revalidatePath("/teacher/grades");
    return { success: true };
}

type CorrectionImpact = {
    enrollment_id: number | null;
    authorization_id: number;
    student_id: string | null;
    old_state: "grouped" | "ungrouped" | "inactive" | "unknown";
    old_group_id: number | null;
    new_state: "grouped" | "ungrouped" | "inactive" | "unknown";
    new_group_id: number | null;
};

type CorrectionReview = {
    review_id: string;
    old_at: string;
    new_at: string;
    impact: CorrectionImpact[];
};

function correctionError(message: string): string {
    if (message.includes("activity_date_changes_graded_participants"))
        return "La fecha propuesta altera o deja sin confirmar los destinatarios de una nota guardada.";
    if (message.includes("activity_review_stale"))
        return "La fecha o el padrón cambiaron desde la revisión. Vuelve a revisar el impacto antes de confirmar.";
    if (message.includes("activity_review_already_used"))
        return "Esta revisión ya fue utilizada. Recarga la página para comprobar la fecha.";
    if (message.includes("activity_review_not_found"))
        return "No se encontró esta revisión para tu usuario y actividad. Realiza una nueva revisión.";
    if (message.includes("activity_time_unchanged"))
        return "La fecha propuesta coincide con la fecha actual.";
    if (message.includes("invalid_activity_correction"))
        return "Indica una fecha pasada o actual y un motivo no vacío.";
    if (message.includes("activity_access_denied"))
        return "No tienes permiso para corregir esta actividad.";
    if (
        message.includes("activity_not_found") ||
        message.includes("activity_time_required")
    )
        return "No se encontró la actividad fechada. Recarga la página.";
    return "No se pudo completar la operación. Inténtalo de nuevo o recarga la página.";
}

export async function reviewActivityDateCorrectionAction(
    courseId: number,
    evaluationId: number,
    proposedAt: string,
    reason: string,
): Promise<
    | { review: CorrectionReview; error?: never }
    | { error: string; review?: never }
> {
    const date = new Date(proposedAt);
    if (
        !Number.isSafeInteger(courseId) ||
        courseId <= 0 ||
        !Number.isSafeInteger(evaluationId) ||
        evaluationId <= 0 ||
        !proposedAt ||
        Number.isNaN(date.getTime()) ||
        !reason.trim()
    ) {
        return { error: "Indica una fecha y hora válidas y un motivo." };
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
        "review_activity_date_correction",
        {
            target_course_id: courseId,
            target_evaluation_id: evaluationId,
            proposed_at: date.toISOString(),
            correction_reason: reason.trim(),
        },
    );
    if (error) return { error: correctionError(error.message) };
    const review = data?.[0] as CorrectionReview | undefined;
    if (!review || !review.review_id || !Array.isArray(review.impact))
        return {
            error: "La revisión no devolvió un impacto válido. Inténtalo de nuevo.",
        };
    return { review };
}

export async function confirmActivityDateCorrectionAction(
    courseId: number,
    evaluationId: number,
    reviewId: string,
) {
    if (
        !Number.isSafeInteger(courseId) ||
        courseId <= 0 ||
        !Number.isSafeInteger(evaluationId) ||
        evaluationId <= 0 ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            reviewId,
        )
    ) {
        return { error: "Revisión inválida. Realiza una nueva revisión." };
    }
    const supabase = await createClient();
    const { error } = await supabase.rpc("confirm_activity_date_correction", {
        target_course_id: courseId,
        target_evaluation_id: evaluationId,
        reviewed_id: reviewId,
    });
    if (error) return { error: correctionError(error.message) };
    revalidatePath("/teacher/grades");
    return { success: true };
}

export async function deleteEvaluationAction(formData: FormData) {
    const evaluationPublicId = String(
        formData.get("evaluation_public_id") ?? "",
    ).trim();

    if (!evaluationPublicId) {
        return { error: "Evaluación inválida" };
    }

    const supabase = await createClient();
    const { error } = await supabase
        .from("course_evaluations")
        .delete()
        .eq("public_id", evaluationPublicId);

    if (error) {
        return {
            error: error.message.includes("grade_attempt_unresolved")
                ? "La evaluación tiene intentos de nota sin resolver. Confírmalos o abandónalos y reconoce las confirmaciones antes de eliminarla."
                : error.message.includes("graded_activity_cannot_be_deleted")
                  ? "La evaluación tiene notas confirmadas y no se puede eliminar."
                  : "No se pudo eliminar la evaluación",
        };
    }

    revalidatePath("/teacher/grades");
    return { success: true };
}

const gradeErrors: Record<string, string> = {
    activity_time_required:
        "Primero registra la fecha de realización de la actividad.",
    group_grade_participants_unknown:
        "Hay pertenencias históricas sin verificar en el curso. Revisa los participantes de la actividad antes de guardar.",
    group_grade_participants_empty:
        "El grupo no tiene integrantes activos autorizados para recibir la nota.",
    group_grade_all_active_participants_already_attributed:
        "Los integrantes activos de este grupo ya tienen una nota asignada en otro grupo para esta evaluación.",
    group_grade_legacy_unverified:
        "La nota anterior está bloqueada hasta verificar sus destinatarios.",
    group_grade_conflict:
        "La nota cambió mientras la editabas. Revisa el valor confirmado antes de reintentar.",
    group_grade_reason_required:
        "Indica un motivo de corrección de hasta 1000 caracteres.",
    group_grade_access_denied:
        "No tienes permiso para guardar notas en este curso.",
    group_grade_resource_not_found:
        "El grupo o la evaluación no pertenece a este curso.",
    group_grade_invalid_initial_reason:
        "El primer registro no admite motivo de corrección.",
    group_grade_invalid_value:
        "Ingresa una nota de 0 a 20 con hasta dos decimales.",
    group_grade_operation_mismatch:
        "El identificador del intento ya corresponde a otros datos. Descarta el intento y revisa la nota.",
    grade_confirmation_unacknowledged:
        "Hay una confirmación anterior sin reconocer. Recarga y revísala antes de confirmar este intento.",
    grade_attempt_foreign_actor:
        "El intento pertenece al docente anterior. Puedes abandonarlo, pero no confirmarlo en su nombre.",
};

export async function discoverCourseGradesAction(courseId: number) {
    if (!Number.isSafeInteger(courseId) || courseId <= 0)
        return { error: "Curso inválido" };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
        "discover_course_grade_attempts",
        { target_course_id: courseId },
    );
    if (error || !Array.isArray(data))
        return { error: "No se pudo comprobar la recuperación de notas." };
    try {
        const recoveries: Record<
            string,
            ReturnType<typeof parseGradeRecovery>
        > = {};
        for (const item of data) {
            if (
                !item ||
                typeof item !== "object" ||
                !Number.isSafeInteger(item.group_id) ||
                item.group_id <= 0 ||
                !Number.isSafeInteger(item.evaluation_id) ||
                item.evaluation_id <= 0
            )
                throw new Error("invalid context");
            const key = `${item.group_id}-${item.evaluation_id}`;
            if (recoveries[key]) throw new Error("duplicate context");
            recoveries[key] = parseGradeRecovery(item);
        }
        return { recoveries };
    } catch {
        return { error: "Respuesta de recuperación inválida." };
    }
}

export async function coordinateGradeAction(formData: FormData) {
    const operation = String(formData.get("operation") ?? "");
    const courseId = Number(formData.get("course_id"));
    const groupId = Number(formData.get("group_id"));
    const evaluationId = Number(formData.get("evaluation_id"));
    const rawGrade = String(formData.get("grade") ?? "").trim();
    const operationId = String(formData.get("operation_id") ?? "");
    const rawRevision = formData.get("revision");
    const revision = Number(rawRevision);

    if (
        ![courseId, groupId, evaluationId].every(
            (id) => Number.isSafeInteger(id) && id > 0,
        ) ||
        !["discover", "prepare", "confirm", "abandon", "acknowledge"].includes(
            operation,
        ) ||
        (operation !== "discover" &&
            (typeof rawRevision !== "string" ||
                !/^\d+$/.test(rawRevision) ||
                !Number.isSafeInteger(revision) ||
                revision > 2_147_483_647 ||
                !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                    operationId,
                )))
    ) {
        return { error: "Datos del curso, grupo o evaluación inválidos" };
    }

    const validation = validateGradeInput(rawGrade);
    if (operation !== "discover" && !validation.ok) {
        return { error: validation.message };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("coordinate_grade_attempt", {
        target_course_id: courseId,
        target_group_id: groupId,
        target_evaluation_id: evaluationId,
        operation,
        ...(operation === "discover"
            ? {}
            : {
                  attempt_id: operationId,
                  attempt_grade: validation.ok ? validation.value : null,
                  attempt_revision: revision,
                  attempt_reason:
                      String(formData.get("reason") ?? "").trim() || null,
              }),
    });

    if (error) {
        const message = error?.message;
        return {
            error:
                (message && gradeErrors[message]) ||
                "Confirmación incierta. Reintenta con los mismos datos para verificar el guardado.",
            conflict: message === "group_grade_conflict",
        };
    }

    if (data === null && operation === "discover") return { recovery: null };
    try {
        let recovery = parseGradeRecovery(data);
        if (
            recovery.state === "confirmed" &&
            !recovery.acknowledged &&
            recovery.canManage
        ) {
            const acknowledged = await supabase.rpc(
                "coordinate_grade_attempt",
                {
                    target_course_id: courseId,
                    target_group_id: groupId,
                    target_evaluation_id: evaluationId,
                    operation: "acknowledge",
                    attempt_id: recovery.attempt.operationId,
                    attempt_grade: Number(recovery.attempt.value),
                    attempt_revision: recovery.attempt.revision,
                    attempt_reason: recovery.attempt.reason || null,
                },
            );
            if (acknowledged.error)
                return {
                    error: "La nota se confirmó, pero no se pudo completar su recuperación. Reintenta.",
                    conflict: false,
                };
            const receipt = parseGradeRecovery(acknowledged.data);
            if (
                receipt.state !== "confirmed" ||
                !receipt.acknowledged ||
                receipt.attempt.operationId !== recovery.attempt.operationId
            )
                throw new Error("Invalid acknowledgement");
            recovery = receipt;
        }
        if (recovery.state === "confirmed") revalidatePath("/teacher/grades");
        return { recovery };
    } catch {
        return {
            error: "Respuesta de recuperación inválida. Reintenta antes de continuar.",
        };
    }
}
