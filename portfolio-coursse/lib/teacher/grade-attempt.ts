export type GradeAttempt = {
    operationId: string;
    value: string;
    revision: number;
    reason: string;
    fallbackParticipants: string[];
};

export function retainGradeAttempt(
    pending: GradeAttempt | undefined,
    payload: Omit<GradeAttempt, "operationId">,
    createId: () => string,
): GradeAttempt {
    return pending ?? { ...payload, operationId: createId() };
}
