"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
    checkPointReceipt,
    coordinatePointAttempt,
    registerPointTransaction,
} from "@/app/teacher/points/actions";
import { VoidPointTransactionButton } from "@/components/teacher/points/void-point-transaction-button";
import { formatLimaDateTime } from "@/lib/teacher/group-config";

import {
    readPointReceipt,
    samePointAttempt,
    type PointAttempt,
} from "./point-receipt";

type Transaction = {
    id: number;
    public_id: string;
    created_by: string;
    is_voided: boolean;
    points: number;
    reason: string | null;
    created_at: string;
    voided_at: string | null;
    voided_by: string | null;
    void_reason: string | null;
};

function movementDate(value: string) {
    return formatLimaDateTime(value) ?? value;
}

export function PointTransactionDialog({
    course,
    period,
    userId,
    student,
}: {
    course: string;
    period: string;
    userId: string;
    student: {
        id: number;
        name: string;
        email: string;
        balance: number;
        transactions: Transaction[];
    };
}) {
    const router = useRouter();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const submittingRef = useRef(false);
    const titleId = useId();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const storageKey = `point-pending:${userId}:${period}:${course}:${student.id}`;

    const [receipt, setReceipt] = useState("");
    const [importText, setImportText] = useState("");

    async function restore(pending: PointAttempt) {
        const outcome = await checkPointReceipt(
            course,
            period,
            student.id,
            pending,
        );
        if (outcome === "confirmed" || outcome === "voided") {
            const stored = localStorage.getItem(storageKey);
            if (stored && samePointAttempt(JSON.parse(stored), pending))
                localStorage.removeItem(storageKey);
            setReceipt("");
            dialogRef.current?.querySelector("form")?.reset();
            setMessage(
                outcome === "voided"
                    ? "El movimiento consta como anulado. No se volvió a registrar."
                    : "El movimiento ya consta en el historial. No se volvió a registrar.",
            );
            return;
        }
        if (outcome === "conflict") throw new Error("conflict");
        const stored = localStorage.getItem(storageKey);
        if (stored && !samePointAttempt(JSON.parse(stored), pending))
            throw new Error("pending");
        localStorage.setItem(storageKey, JSON.stringify(pending));
        setReceipt(JSON.stringify({ context: storageKey, ...pending }));
        const form = dialogRef.current!.querySelector("form")!;
        (form.elements.namedItem("points") as HTMLInputElement).value = String(
            pending.points,
        );
        const select = form.elements.namedItem("reason") as HTMLSelectElement;
        if (
            ![...select.options].some(
                (option) => option.value === pending.reason,
            )
        ) {
            select.add(new Option(pending.reason, pending.reason));
        }
        select.value = pending.reason;
        setMessage(
            "Guarda el comprobante antes de confirmar. Si pierdes la respuesta, recupéralo y confirma el mismo intento.",
        );
    }

    async function openDialog() {
        setMessage("");
        setReceipt("");
        setImportText("");
        submittingRef.current = false;
        setIsSubmitting(false);
        try {
            const serverPending = await coordinatePointAttempt(
                course,
                period,
                student.id,
                "discover",
            );
            const legacy = sessionStorage.getItem(storageKey);
            let raw = localStorage.getItem(storageKey);
            if (legacy && !raw) {
                localStorage.setItem(storageKey, legacy);
                raw = legacy;
            }
            const local = raw ? (JSON.parse(raw) as PointAttempt) : null;
            if (local) await restore(local);
            else if (serverPending) await restore(serverPending);
            if (
                legacy &&
                raw &&
                samePointAttempt(JSON.parse(legacy), JSON.parse(raw))
            )
                sessionStorage.removeItem(storageKey);
            if (
                local &&
                serverPending &&
                !samePointAttempt(local, serverPending)
            ) {
                setMessage(
                    "Hay un comprobante local distinto del intento pendiente en el servidor. Conserva y verifica el comprobante local antes de descartarlo; después vuelve a abrir el diálogo para recuperar el intento del servidor.",
                );
            } else if (
                legacy &&
                raw &&
                !samePointAttempt(JSON.parse(legacy), JSON.parse(raw))
            ) {
                setMessage(
                    "Hay otro comprobante en esta sesión. Se conservó; resuelve el comprobante local y vuelve a abrir el diálogo.",
                );
            }
        } catch {
            setMessage(
                "No se pudo consultar o recuperar el intento pendiente. Comprueba la conexión y el almacenamiento del navegador; cierra y vuelve a abrir el diálogo antes de registrar puntos.",
            );
        }
        dialogRef.current?.showModal();
    }

    return (
        <>
            <button
                type="button"
                onClick={openDialog}
                className="min-h-9 rounded-xl border border-border bg-surface-muted px-3 py-2 text-sm font-semibold text-foreground transition hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
                Ver movimientos
            </button>
            <dialog
                ref={dialogRef}
                aria-labelledby={titleId}
                className="m-auto w-[min(100%-2rem,42rem)] overscroll-contain rounded-3xl border border-white/25 bg-transparent p-0 text-foreground shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm"
            >
                <form
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (submittingRef.current) return;
                        submittingRef.current = true;
                        setIsSubmitting(true);
                        let confirming = false;
                        try {
                            const form = event.currentTarget;
                            const data = new FormData(form);
                            const points = Number(data.get("points"));
                            const reason = String(
                                data.get("reason") ?? "",
                            ).trim();
                            const raw = localStorage.getItem(storageKey);
                            const pending = raw ? JSON.parse(raw) : null;
                            if (
                                pending &&
                                (pending.points !== points ||
                                    pending.reason !== reason)
                            ) {
                                event.preventDefault();
                                setMessage(
                                    "El envío pendiente tiene otros datos. Reinténtalo sin cambios o consulta el historial antes de descartarlo.",
                                );
                                return;
                            }
                            const id = pending?.id ?? crypto.randomUUID();
                            if (
                                !pending ||
                                !receipt ||
                                readPointReceipt(receipt, storageKey).id !==
                                    pending.id
                            ) {
                                event.preventDefault();
                                const prepared = await coordinatePointAttempt(
                                    course,
                                    period,
                                    student.id,
                                    "prepare",
                                    { id, points, reason },
                                );
                                if (!prepared || prepared.state !== "pending")
                                    throw new Error("attempt unavailable");
                                await restore(prepared);
                                return;
                            }
                            event.preventDefault();
                            const prepared = await coordinatePointAttempt(
                                course,
                                period,
                                student.id,
                                "prepare",
                                { id, points, reason },
                            );
                            if (
                                !prepared ||
                                prepared.id !== id ||
                                prepared.state !== "pending"
                            ) {
                                if (prepared?.state === "pending") {
                                    setMessage(
                                        "Otro intento está pendiente en el servidor. Conserva y verifica el comprobante local antes de descartarlo; después vuelve a abrir el diálogo.",
                                    );
                                } else {
                                    setMessage(
                                        "El intento ya no está pendiente. Consulta el historial antes de continuar.",
                                    );
                                }
                                return;
                            }
                            (
                                form.elements.namedItem(
                                    "transaction_public_id",
                                ) as HTMLInputElement
                            ).value = id;
                            data.set("transaction_public_id", id);
                            confirming = true;
                            const result = await registerPointTransaction(data);
                            if (result === "confirmed") {
                                const stored = localStorage.getItem(storageKey);
                                if (
                                    stored &&
                                    samePointAttempt(JSON.parse(stored), {
                                        id,
                                        points,
                                        reason,
                                    })
                                )
                                    localStorage.removeItem(storageKey);
                                setReceipt("");
                                form.reset();
                                setMessage("El movimiento fue confirmado.");
                                router.refresh();
                            } else {
                                setMessage(
                                    result === "transaction"
                                        ? "El movimiento fue rechazado. Conserva el comprobante y consulta el historial antes de continuar."
                                        : "No se pudo confirmar el resultado. Conserva el comprobante y consulta el historial antes de reintentar el mismo intento.",
                                );
                            }
                        } catch {
                            setMessage(
                                confirming
                                    ? "Se perdió la respuesta de confirmación. No se sabe si se registraron los puntos; conserva el comprobante y consulta el historial antes de reintentar el mismo intento."
                                    : "No se pudo comprobar la preparación; no se confirmaron puntos. Comprueba la conexión, cierra y vuelve a abrir el diálogo para recuperar cualquier intento pendiente antes de continuar.",
                            );
                        } finally {
                            submittingRef.current = false;
                            setIsSubmitting(false);
                        }
                    }}
                    className="glass-strong rounded-3xl p-6 sm:p-8"
                >
                    <input type="hidden" name="course" value={course} />
                    <input type="hidden" name="period" value={period} />
                    <input
                        type="hidden"
                        name="transaction_public_id"
                        defaultValue=""
                    />

                    <input
                        type="hidden"
                        name="authorized_student_id"
                        value={student.id}
                    />
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <h2
                                id={titleId}
                                className="truncate text-sm font-semibold"
                            >
                                {student.name}
                            </h2>
                            <p className="mt-1 truncate text-sm text-muted">
                                {student.email}
                            </p>
                            <p className="mt-4 text-xs text-muted">
                                Saldo actual{" "}
                                <span className="ml-1 text-xl font-semibold text-foreground tabular-nums">
                                    {student.balance > 0
                                        ? `+${student.balance}`
                                        : student.balance}
                                </span>
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => dialogRef.current?.close()}
                            aria-label="Cerrar movimientos"
                            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface-muted text-lg text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                            ×
                        </button>
                    </div>
                    <p className="mt-4 text-sm text-muted">
                        Que no haya un intento pendiente en el servidor no
                        demuestra que un guardado anterior desde otro
                        dispositivo haya fallado. Comprueba el historial y
                        conserva o recupera su comprobante antes de registrar
                        otro movimiento.
                    </p>
                    {receipt ? (
                        <label className="mt-4 block text-sm">
                            Comprobante privado (cópialo para otro dispositivo)
                            <input
                                className="block w-full"
                                readOnly
                                value={receipt}
                                onFocus={(e) => e.target.select()}
                            />
                        </label>
                    ) : (
                        <details className="mt-4 text-sm">
                            <summary>Recuperar con comprobante</summary>
                            <label>
                                Comprobante privado{" "}
                                <input
                                    value={importText}
                                    onChange={(e) =>
                                        setImportText(e.target.value)
                                    }
                                />
                            </label>
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        const attempt = readPointReceipt(
                                            importText,
                                            storageKey,
                                        );
                                        if (localStorage.getItem(storageKey))
                                            throw new Error("pending");
                                        await restore(attempt);
                                        setImportText("");
                                    } catch {
                                        setMessage(
                                            "No se recuperó el comprobante. Comprueba docente, curso, periodo, alumno y si ya hay un intento pendiente.",
                                        );
                                    }
                                }}
                            >
                                Verificar intento
                            </button>
                        </details>
                    )}
                    {message && (
                        <div role="alert" className="mt-4 text-sm text-danger">
                            <p>{message}</p>
                            {receipt && (
                                <button
                                    type="button"
                                    className="mt-2 inline-flex min-h-9 items-center rounded-lg px-2 py-1 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                    onClick={async () => {
                                        if (
                                            window.confirm(
                                                "Si el envío anterior sí se guardó, descartarlo y volver a registrar puede duplicar los puntos. Consulta el historial antes de continuar. ¿Descartar?",
                                            )
                                        ) {
                                            try {
                                                const attempt =
                                                    readPointReceipt(
                                                        receipt,
                                                        storageKey,
                                                    );
                                                const result =
                                                    await coordinatePointAttempt(
                                                        course,
                                                        period,
                                                        student.id,
                                                        "abandon",
                                                        attempt,
                                                    );
                                                if (
                                                    !result ||
                                                    result.state !== "abandoned"
                                                ) {
                                                    setMessage(
                                                        "El movimiento ya fue confirmado. Consulta el historial.",
                                                    );
                                                    return;
                                                }
                                                const stored =
                                                    localStorage.getItem(
                                                        storageKey,
                                                    );
                                                if (
                                                    stored &&
                                                    samePointAttempt(
                                                        JSON.parse(stored),
                                                        readPointReceipt(
                                                            receipt,
                                                            storageKey,
                                                        ),
                                                    )
                                                )
                                                    localStorage.removeItem(
                                                        storageKey,
                                                    );
                                                setReceipt("");
                                                setMessage("");
                                            } catch {
                                                setMessage(
                                                    "No se pudo descartar el intento pendiente.",
                                                );
                                            }
                                        }
                                    }}
                                >
                                    Descartar intento pendiente
                                </button>
                            )}
                        </div>
                    )}
                    <div className="mt-6 border-y border-border py-5">
                        <p className="text-xs font-semibold uppercase tracking-[.14em] text-accent">
                            Registrar movimiento
                        </p>
                        <div className="mt-3 grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
                            <label className="text-sm text-muted">
                                Puntos
                                <input
                                    name="points"
                                    type="number"
                                    required
                                    placeholder="Ej. +2"
                                    autoComplete="off"
                                    className="mt-2 min-h-9 w-full rounded-xl border border-border bg-surface-muted px-3 py-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                />
                            </label>
                            <label className="text-sm text-muted">
                                Motivo <span className="text-xs">opcional</span>
                                <select
                                    name="reason"
                                    defaultValue=""
                                    className="mt-2 min-h-9 w-full rounded-xl border border-border bg-surface-muted px-3 py-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                >
                                    <option value="">Sin motivo</option>
                                    <option>Participación</option>
                                    <option>Actividad</option>
                                    <option>Asistencia</option>
                                    <option>Colaboración</option>
                                    <option>Otro</option>
                                </select>
                            </label>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="min-h-9 self-end rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:bg-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-60"
                            >
                                {receipt
                                    ? "Confirmar movimiento"
                                    : "Preparar movimiento"}
                            </button>
                        </div>
                    </div>
                    <div className="mt-6">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">
                                Historial
                            </p>
                            <p className="text-xs text-muted">
                                {student.transactions.length} movimientos
                            </p>
                        </div>
                        <p className="mt-2 text-xs text-muted">
                            Los movimientos anulados se conservan en el
                            historial, pero no cuentan en el saldo ni en la
                            exportación.
                        </p>
                        <div className="mt-3 max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface-muted/40">
                            {student.transactions.map((transaction) => (
                                <div
                                    key={transaction.id}
                                    className="flex items-start justify-between gap-4 px-4 py-3"
                                >
                                    <div>
                                        {transaction.is_voided && (
                                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                                                Anulado · no cuenta en el saldo
                                            </p>
                                        )}
                                        <p className="text-sm">
                                            {transaction.reason || "Sin motivo"}
                                        </p>
                                        <p className="mt-1 text-xs text-muted">
                                            {movementDate(
                                                transaction.created_at,
                                            )}
                                        </p>
                                        {transaction.is_voided && (
                                            <div className="mt-2 space-y-1 text-xs text-muted">
                                                <p>
                                                    Fecha de anulación:{" "}
                                                    {transaction.voided_at
                                                        ? movementDate(
                                                              transaction.voided_at,
                                                          )
                                                        : "No disponible"}
                                                </p>
                                                <p className="break-all">
                                                    Responsable (ID):{" "}
                                                    {transaction.voided_by ??
                                                        "No disponible"}
                                                </p>
                                                <p className="break-words">
                                                    Motivo de anulación:{" "}
                                                    {transaction.void_reason ||
                                                        "No disponible"}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                        {!transaction.is_voided && (
                                            <VoidPointTransactionButton
                                                transactionId={transaction.id}
                                                course={course}
                                                period={period}
                                            />
                                        )}
                                        <p
                                            className={
                                                transaction.is_voided
                                                    ? "font-semibold tabular-nums text-muted line-through"
                                                    : transaction.points > 0
                                                      ? "font-semibold tabular-nums text-accent"
                                                      : "font-semibold tabular-nums text-danger"
                                            }
                                        >
                                            {transaction.points > 0
                                                ? `+${transaction.points}`
                                                : transaction.points}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            {!student.transactions.length && (
                                <p className="px-4 py-6 text-sm text-muted">
                                    Aún no hay movimientos registrados.
                                </p>
                            )}
                        </div>
                    </div>
                </form>
            </dialog>
        </>
    );
}
