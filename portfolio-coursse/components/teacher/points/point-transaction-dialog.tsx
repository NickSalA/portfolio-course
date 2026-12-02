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
    clearAcknowledgedPointReceipts,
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
    const [ready, setReady] = useState(false);

    async function restore(
        pending: PointAttempt,
        unacknowledged = false,
        justRegistered = false,
    ) {
        const outcome = await checkPointReceipt(
            course,
            period,
            student.id,
            pending,
        );
        if (unacknowledged && outcome !== "confirmed" && outcome !== "voided")
            throw new Error("confirmed movement unavailable");
        if (outcome === "confirmed" || outcome === "voided") {
            if (unacknowledged) {
                const result = await coordinatePointAttempt(
                    course,
                    period,
                    student.id,
                    "acknowledge",
                    pending,
                );
                if (
                    !result ||
                    result.id !== pending.id ||
                    result.state !== "confirmed" ||
                    !result.acknowledged
                )
                    throw new Error("acknowledgement uncertain");
                if (
                    !clearAcknowledgedPointReceipts(
                        [() => localStorage, () => sessionStorage],
                        storageKey,
                        pending,
                    )
                )
                    throw new Error("storage unavailable");
                router.refresh();
            }
            const stored = localStorage.getItem(storageKey);
            if (stored && samePointAttempt(JSON.parse(stored), pending))
                localStorage.removeItem(storageKey);
            setReceipt("");
            dialogRef.current?.querySelector("form")?.reset();
            setMessage(
                outcome === "voided"
                    ? "El movimiento consta como anulado. No se volvió a registrar."
                    : justRegistered
                      ? "Puntos registrados correctamente."
                      : "El movimiento ya consta en el historial. No se volvió a registrar.",
            );
            return;
        }
        if (outcome === "conflict") throw new Error("conflict");
        const stored = localStorage.getItem(storageKey);
        if (stored && !samePointAttempt(JSON.parse(stored), pending))
            throw new Error("pending");
        localStorage.setItem(storageKey, JSON.stringify(pending));
        setReceipt(JSON.stringify(pending));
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
            "Hay un registro pendiente. Revisa sus datos y continúa o descártalo.",
        );
    }

    async function openDialog() {
        setMessage("");
        setReceipt("");
        setReady(false);
        submittingRef.current = false;
        setIsSubmitting(false);
        try {
            let serverPending = await coordinatePointAttempt(
                course,
                period,
                student.id,
                "discover",
            );
            while (serverPending?.state === "confirmed") {
                await restore(serverPending, true);
                serverPending = await coordinatePointAttempt(
                    course,
                    period,
                    student.id,
                    "discover",
                );
            }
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
                serverPending.state !== "confirmed" &&
                !samePointAttempt(local, serverPending)
            ) {
                setMessage(
                    "Hay registros pendientes distintos en este navegador y en el servidor. Revisa el historial y resuelve primero el registro mostrado.",
                );
            } else if (
                legacy &&
                raw &&
                !samePointAttempt(JSON.parse(legacy), JSON.parse(raw))
            ) {
                setMessage(
                    "Hay otro registro pendiente en esta sesión. Resuelve primero el registro mostrado y vuelve a abrir el diálogo.",
                );
            }
            setReady(true);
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
                onCancel={(event) => {
                    if (submittingRef.current) event.preventDefault();
                }}
                className="m-auto w-[min(100%-2rem,42rem)] overscroll-contain rounded-3xl border border-white/25 bg-transparent p-0 text-foreground shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm"
            >
                <form
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (submittingRef.current || !ready) return;
                        submittingRef.current = true;
                        setIsSubmitting(true);
                        let confirming = false;
                        let confirmedByServer = false;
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
                            const prepared = await coordinatePointAttempt(
                                course,
                                period,
                                student.id,
                                "prepare",
                                { id, points, reason },
                            );
                            if (prepared?.state === "confirmed") {
                                await restore(
                                    prepared,
                                    prepared.recovery_required,
                                );
                                return;
                            }
                            if (
                                !prepared ||
                                prepared.state !== "pending" ||
                                !samePointAttempt(prepared, {
                                    id,
                                    points,
                                    reason,
                                })
                            ) {
                                setReady(false);
                                setMessage(
                                    "Hay otro registro pendiente. Cierra y vuelve a abrir para revisarlo.",
                                );
                                return;
                            }
                            localStorage.setItem(
                                storageKey,
                                JSON.stringify({ id, points, reason }),
                            );
                            setReceipt(JSON.stringify({ id, points, reason }));
                            (
                                form.elements.namedItem(
                                    "transaction_public_id",
                                ) as HTMLInputElement
                            ).value = id;
                            data.set("transaction_public_id", id);
                            confirming = true;
                            const result = await registerPointTransaction(data);
                            if (result === "confirmed") {
                                confirmedByServer = true;
                                setReady(false);
                                await restore(
                                    { id, points, reason },
                                    true,
                                    true,
                                );
                                setReady(true);
                                router.refresh();
                            } else {
                                setReady(false);
                                setMessage(
                                    result === "transaction"
                                        ? "El movimiento fue rechazado. Revisa los datos y el historial antes de continuar."
                                        : "No se pudo confirmar el resultado. Cierra y vuelve a abrir para recuperar el registro.",
                                );
                            }
                        } catch {
                            setReady(false);
                            setMessage(
                                confirmedByServer
                                    ? "El servidor confirmó el movimiento, pero no se pudo consultar su estado actual. Cierra y vuelve a abrir para recuperarlo antes de continuar."
                                    : confirming
                                      ? "Se perdió la respuesta. Cierra y vuelve a abrir para recuperar el registro antes de continuar."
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
                            disabled={isSubmitting}
                            aria-label="Cerrar movimientos"
                            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface-muted text-lg text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                            ×
                        </button>
                    </div>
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
                                                const attempt = JSON.parse(
                                                    receipt,
                                                ) as PointAttempt;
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
                                                        JSON.parse(
                                                            receipt,
                                                        ) as PointAttempt,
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
                                disabled={isSubmitting || !ready}
                                className="min-h-9 self-end rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:bg-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-60"
                            >
                                {isSubmitting
                                    ? "Registrando…"
                                    : receipt
                                      ? "Continuar registro"
                                      : "Registrar movimiento"}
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
