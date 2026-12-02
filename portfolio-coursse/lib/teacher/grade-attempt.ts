export type GradeAttempt = {
    operationId: string;
    value: string;
    revision: number;
    reason: string;
    fallbackParticipants: string[];
};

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
