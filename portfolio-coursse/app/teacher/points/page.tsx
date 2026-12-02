import Link from "next/link";
import { CourseContextSwitcher } from "@/components/teacher/courses/course-context-switcher";
import { ModuleHeader } from "@/components/teacher/shared/module-header";
import { PointsStudentList } from "@/components/teacher/points/points-student-list";
import { getTeacherContext } from "@/lib/teacher/get-context";

export default async function PointsPage({
    searchParams,
}: {
    searchParams: Promise<{ period?: string; course?: string; error?: string }>;
}) {
    const {
        period: requestedPeriod,
        course: requestedCourse,
        error,
    } = await searchParams;
    const { supabase, user, selectedPeriod } = await getTeacherContext({
        requestedPeriodPublicId: requestedPeriod,
    });
    const { data: courses } = selectedPeriod
        ? await supabase
              .from("courses")
              .select("id, public_id, name")
              .eq("teacher_id", user.id)
              .eq("period_id", selectedPeriod.id)
              .eq("active", true)
              .order("name")
        : { data: [] };
    const selectedCourse =
        (courses ?? []).find(
            (course) => course.public_id === requestedCourse,
        ) ?? null;
    const { data: students } = selectedCourse
        ? await supabase
              .from("authorized_students")
              .select(
                  "id, full_name, email, point_transactions(id, public_id, created_by, points, reason, created_at, is_voided, voided_at, voided_by, void_reason)",
              )
              .eq("course_id", selectedCourse.id)
              .eq("status", "active")
              .order("full_name")
        : { data: [] };
    return (
        <main className="px-5 py-8 sm:px-8 sm:py-10">
            <div className="mx-auto max-w-6xl">
                <ModuleHeader
                    eyebrow="Puntos"
                    title={
                        selectedCourse
                            ? selectedCourse.name
                            : "Movimientos de puntos"
                    }
                    description={
                        selectedCourse
                            ? "Registra ajustes y consulta el saldo derivado de cada alumno autorizado."
                            : "Selecciona un curso para registrar y consultar movimientos de puntos."
                    }
                    aside={
                        selectedPeriod && (
                            <span className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent">
                                {selectedPeriod.code}
                            </span>
                        )
                    }
                />
                {(error === "transaction" || error === "uncertain") && (
                    <p
                        role="alert"
                        className="mt-6 rounded-xl border border-danger bg-surface px-4 py-3 text-sm text-danger"
                    >
                        {error === "uncertain"
                            ? "No se pudo confirmar el resultado. Actualiza el historial: si era un registro, abre los movimientos para recuperarlo; si era una anulación, comprueba si ya figura como anulado."
                            : "Operación rechazada. Comprueba el contexto, los datos y el historial antes de reintentar."}
                    </p>
                )}
                {selectedPeriod && (
                    <div className="mt-6">
                        <CourseContextSwitcher
                            courses={(courses ?? []).map((course) => ({
                                publicId: course.public_id,
                                name: course.name,
                            }))}
                        />
                    </div>
                )}
                {selectedCourse ? (
                    <PointsStudentList
                        course={selectedCourse.public_id}
                        userId={user.id}
                        courseName={selectedCourse.name}
                        period={selectedPeriod?.public_id ?? ""}
                        students={students ?? []}
                    />
                ) : (
                    <section className="mt-6">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                            Cursos
                        </p>
                        <h2 className="mt-2 text-xl font-semibold">
                            Selecciona un curso
                        </h2>
                        <div className="mt-4 grid gap-3 md:grid-cols-2">
                            {(courses ?? []).map((course) => (
                                <Link
                                    key={course.id}
                                    href={`/teacher/points?period=${selectedPeriod?.public_id}&course=${course.public_id}`}
                                    className="glass flex items-center justify-between rounded-2xl border border-white/25 p-5 transition hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                >
                                    <span className="font-medium">
                                        {course.name}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="text-xl text-muted"
                                    >
                                        →
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
