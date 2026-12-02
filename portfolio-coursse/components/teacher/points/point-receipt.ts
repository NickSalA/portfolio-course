export function pointErrorOutcome(error: { code?: string }) {
    return error.code && /^(22|23|28|42|P0)/.test(error.code)
        ? "transaction"
        : "uncertain";
}

export type PointAttempt = { id: string; points: number; reason: string };

export function clearMatchingPointReceipt(
    storage: Storage,
    key: string,
    attempt: PointAttempt,
): boolean {
    try {
        const stored = storage.getItem(key);
        if (stored && samePointAttempt(JSON.parse(stored), attempt))
            storage.removeItem(key);
        return true;
    } catch {
        return false;
    }
}

export function clearAcknowledgedPointReceipts(
    storages: (() => Storage)[],
    key: string,
    attempt: PointAttempt,
): boolean {
    return storages
        .map((getStorage) => {
            try {
                return clearMatchingPointReceipt(getStorage(), key, attempt);
            } catch {
                return false;
            }
        })
        .every(Boolean);
}

export async function restoreConfirmedPoint(
    restore: () => Promise<void>,
    blockForm: () => void,
): Promise<void> {
    try {
        await restore();
    } catch (error) {
        blockForm();
        throw error;
    }
}

export function samePointAttempt(a: PointAttempt, b: PointAttempt) {
    return a.id === b.id && a.points === b.points && a.reason === b.reason;
}

export function readPointReceipt(raw: string, context: string): PointAttempt {
    const value = JSON.parse(raw);
    if (
        value.context !== context ||
        typeof value.id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            value.id,
        ) ||
        !Number.isSafeInteger(value.points) ||
        !value.points ||
        typeof value.reason !== "string"
    ) {
        throw new Error("Comprobante inválido o de otro contexto");
    }
    return { id: value.id, points: value.points, reason: value.reason };
}

export function pointOutcome(
    attempt: PointAttempt,
    user: string,
    history: readonly {
        public_id: string;
        created_by: string;
        points: number;
        reason: string | null;
        is_voided: boolean;
    }[],
) {
    const row = history.find((t) => t.public_id === attempt.id);
    if (!row) return "unknown";
    if (
        row.created_by !== user ||
        row.points !== attempt.points ||
        (row.reason ?? "") !== attempt.reason
    )
        return "conflict";
    return row.is_voided ? "voided" : "confirmed";
}
