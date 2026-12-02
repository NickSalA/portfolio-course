"use server";

import { revalidatePath } from "next/cache";

import {
    mapGroupSelectionRpcError,
    STUDENT_GROUP_ERROR_MESSAGES,
    type GroupSelectionErrorCode,
} from "@/lib/student/group-selection";
import { createClient } from "@/lib/supabase/server";

export type SelectStudentGroupActionResult =
    | { ok: true; groupId: number }
    | { ok: false; code: GroupSelectionErrorCode; error: string };

/**
 * Selects or switches a student's group via `select_course_group` and returns structured feedback.
 */
export async function selectStudentGroupAction(
    enrollmentId: number,
    groupId: number,
    expectedRevision: number,
): Promise<SelectStudentGroupActionResult> {
    if (
        !Number.isSafeInteger(enrollmentId) ||
        enrollmentId <= 0 ||
        !Number.isSafeInteger(groupId) ||
        groupId <= 0 ||
        !Number.isSafeInteger(expectedRevision) ||
        expectedRevision < 0
    ) {
        return {
            ok: false,
            code: "group",
            error: STUDENT_GROUP_ERROR_MESSAGES.group,
        };
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("select_course_group_versioned", {
        enrollment_id: enrollmentId,
        selected_group_id: groupId,
        expected_revision: expectedRevision,
    });

    if (error) {
        const mapped = mapGroupSelectionRpcError(error.message);
        return { ok: false, code: mapped.code, error: mapped.message };
    }

    revalidatePath("/student");
    return { ok: true, groupId };
}

export async function recoverStudentGroupAction(
    enrollmentId: number,
): Promise<boolean> {
    if (!Number.isSafeInteger(enrollmentId) || enrollmentId <= 0) return false;
    const supabase = await createClient();
    const { error } = await supabase.rpc("recover_course_group_selection", {
        enrollment_id: enrollmentId,
    });
    if (error) return false;
    revalidatePath("/student");
    return true;
}
