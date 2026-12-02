export type GradeAttempt = {
    operationId: string;
    value: string;
    revision: number;
    reason: string;
    fallbackParticipants: string[];
};

export type GradeRecovery = {
    attempt: GradeAttempt;
    state: "pending" | "confirmed" | "abandoned";
    resultRevision: number | null;
    acknowledged: boolean;
    canManage: boolean;
    canConfirm: boolean;
};

export function selectGradeRecovery(
    server: GradeRecovery | undefined,
    receipt: GradeRecovery,
): GradeRecovery {
    if (
        !server ||
        server.attempt.operationId === receipt.attempt.operationId ||
        (receipt.state === "confirmed" && !receipt.acknowledged)
    )
        return receipt;

    return server;
}

export async function reconcileGradeReceipts(
    local: Record<string, GradeAttempt>,
    snapshot: Record<string, GradeRecovery>,
    reconcile: (key: string, attempt: GradeAttempt) => Promise<GradeRecovery>,
): Promise<{
    recoveries: Record<string, GradeRecovery>;
    failed: Record<string, boolean>;
}> {
    const recoveries = { ...snapshot };
    const failed: Record<string, boolean> = {};
    const results = await Promise.all(
        Object.entries(local).map(async ([key, attempt]) => {
            try {
                return { key, recovery: await reconcile(key, attempt) };
            } catch {
                return { key, recovery: undefined };
            }
        }),
    );
    for (const { key, recovery } of results) {
        if (recovery)
            recoveries[key] = selectGradeRecovery(recoveries[key], recovery);
        else {
            failed[key] = true;
            // Do not replace the local receipt with an unverified snapshot.
            delete recoveries[key];
        }
    }
    return { recoveries, failed };
}

export function parseGradeRecovery(data: unknown): GradeRecovery {
    if (!data || typeof data !== "object")
        throw new Error("Respuesta de recuperación inválida");
    const r = data as Record<string, unknown>;
    if (
        typeof r.id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            r.id,
        ) ||
        typeof r.grade !== "number" ||
        !Number.isFinite(r.grade) ||
        r.grade < 0 ||
        r.grade > 20 ||
        typeof r.expected_revision !== "number" ||
        !Number.isSafeInteger(r.expected_revision) ||
        r.expected_revision < 0 ||
        typeof r.reason !== "string" ||
        !["pending", "confirmed", "abandoned"].includes(String(r.state)) ||
        !(
            r.result_revision === null ||
            (typeof r.result_revision === "number" &&
                Number.isSafeInteger(r.result_revision) &&
                r.result_revision > 0)
        ) ||
        typeof r.acknowledged !== "boolean" ||
        typeof r.can_manage !== "boolean" ||
        typeof r.can_confirm !== "boolean" ||
        (r.state === "confirmed") !== (r.result_revision !== null) ||
        (r.acknowledged && r.state !== "confirmed")
    ) {
        throw new Error("Respuesta de recuperación inválida");
    }
    return {
        attempt: {
            operationId: r.id,
            value: String(r.grade),
            revision: r.expected_revision,
            reason: r.reason,
            fallbackParticipants: [],
        },
        state: r.state as GradeRecovery["state"],
        resultRevision: r.result_revision as number | null,
        acknowledged: r.acknowledged,
        canManage: r.can_manage,
        canConfirm: r.can_confirm,
    };
}

export type GradeAttemptContext = {
    userId: string;
    periodId: number;
    courseId: number;
    groupId: number;
    evaluationId: number;
};

type AttemptStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function gradeAttemptKey(context: GradeAttemptContext): string {
    return `grade-attempt:v1:${context.userId}:${context.periodId}:${context.courseId}:${context.groupId}:${context.evaluationId}`;
}

export function readGradeAttempt(
    storage: AttemptStorage,
    context: GradeAttemptContext,
): GradeAttempt | undefined {
    const raw = storage.getItem(gradeAttemptKey(context));
    if (raw === null) return undefined;
    let value: unknown;
    try {
        value = JSON.parse(raw);
    } catch {
        throw new Error("Intento de nota ilegible");
    }
    if (!value || typeof value !== "object")
        throw new Error("Intento de nota inválido");
    const attempt = value as Record<string, unknown>;
    if (
        typeof attempt.operationId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            attempt.operationId,
        ) ||
        typeof attempt.value !== "string" ||
        typeof attempt.revision !== "number" ||
        !Number.isSafeInteger(attempt.revision) ||
        attempt.revision < 0 ||
        typeof attempt.reason !== "string" ||
        !Array.isArray(attempt.fallbackParticipants) ||
        !attempt.fallbackParticipants.every(
            (name: unknown) => typeof name === "string",
        )
    ) {
        throw new Error("Intento de nota inválido");
    }
    return attempt as GradeAttempt;
}

export function writeGradeAttempt(
    storage: AttemptStorage,
    context: GradeAttemptContext,
    attempt: GradeAttempt,
): void {
    storage.setItem(gradeAttemptKey(context), JSON.stringify(attempt));
}

export function removeGradeAttempt(
    storage: AttemptStorage,
    context: GradeAttemptContext,
    operationId: string,
): void {
    const current = readGradeAttempt(storage, context);
    if (current && current.operationId !== operationId) {
        throw new Error("El intento guardado ha cambiado");
    }
    if (current) storage.removeItem(gradeAttemptKey(context));
}

export function retainGradeAttempt(
    pending: GradeAttempt | undefined,
    payload: Omit<GradeAttempt, "operationId">,
    createId: () => string,
): GradeAttempt {
    return pending ?? { ...payload, operationId: createId() };
}
