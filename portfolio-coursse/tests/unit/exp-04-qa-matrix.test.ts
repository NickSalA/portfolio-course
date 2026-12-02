import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import {
	buildCourseExportRows,
	COURSE_EXPORT_SHEET_NAME,
	renderCourseExportXlsxBuffer,
	type CourseExportEvaluation,
	type CourseExportGradeAttribution,
	type CourseExportStudent,
} from "../../lib/export/course-export";

const mockCreateClient = vi.fn();
const mockLoadCourseExportForTeacher = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
	createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/export/get-course-export", () => ({
	loadCourseExportForTeacher: (args: unknown) =>
		mockLoadCourseExportForTeacher(args),
}));

import { GET } from "../../app/api/teacher/courses/[coursePublicId]/export/route";

const COURSE_UUID = "11111111-1111-4111-8111-111111111111";
const TEACHER_UUID = "22222222-2222-4222-8222-222222222222";

function parseXlsxRows(buffer: Buffer): (string | number | null)[][] {
	const workbook = XLSX.read(buffer, { type: "buffer" });
	expect(workbook.SheetNames).toEqual([COURSE_EXPORT_SHEET_NAME]);
	const sheet = workbook.Sheets[COURSE_EXPORT_SHEET_NAME];
	return XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
		header: 1,
		defval: null,
	});
}

describe("EXP-04 QA matrix: calculation, XLSX output, historical attribution, and repeatability", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("renders a readable XLSX covering full grades, pending vs explicit zero, limit 20, zero balance, exhausted margin, surplus, negative balance, voided movements, final rounding, and A->B transfer", () => {
		const evaluations: CourseExportEvaluation[] = [
			{ id: 1, name: "T1", position: 1, performedAt: "2026-11-01T15:00:00Z" },
			{ id: 2, name: "T2", position: 2, performedAt: "2026-11-08T15:00:00Z" },
			{ id: 3, name: "T3", position: 3, performedAt: "2026-11-15T15:00:00Z" },
		];

		const students: CourseExportStudent[] = [
			{
				authorizedStudentId: 1,
				fullName: "Ana Margen y Excedente",
				email: "ana@example.test",
				status: "active",
				movements: [
					{ points: 15, isVoided: false },
					{ points: 99, isVoided: true },
				],
			},
			{
				authorizedStudentId: 2,
				fullName: "Beto Redondeo Final",
				email: "beto@example.test",
				status: "active",
				movements: [{ points: 1, isVoided: false }],
			},
			{
				authorizedStudentId: 3,
				fullName: "Camilo Cero y Negativo",
				email: "camilo@example.test",
				status: "active",
				movements: [
					{ points: -3, isVoided: false },
					{ points: 5, isVoided: true },
				],
			},
			{
				authorizedStudentId: 4,
				fullName: "Diana Limite 20",
				email: "diana@example.test",
				status: "active",
				movements: [{ points: 4, isVoided: false }],
			},
			{
				authorizedStudentId: 5,
				fullName: "Elena Saldo Cero",
				email: "elena@example.test",
				status: "active",
				movements: [],
			},
			{
				authorizedStudentId: 6,
				fullName: "Fabian Pendiente",
				email: "fabian@example.test",
				status: "active",
				movements: [{ points: 5, isVoided: false }],
			},
		];

		// Ana: T1=10 (A), T2=18 (B), T3=20 -> base=16, margin=12, saldo=15, applied=12, surplus=3, adj=20
		// Beto: T1=10, T2=10, T3=11, saldo=1 -> base=10.33, adj=10.67 (half-up on final only)
		// Camilo: T1=0 (explicit zero), T2=1, T3=0, saldo=-3 -> base=0.33, applied=-1, surplus=-2, adj=0
		// Diana: T1=20, T2=20, T3=20, saldo=4 -> base=20, applied=0, surplus=4, adj=20
		// Elena: T1=12, T2=16, T3=14, saldo=0 -> base=14, applied=0, surplus=0, adj=14
		// Fabian: T1=0 (explicit zero), T2=pending (null), T3=18 -> base=pending, adj=pending
		const attributions: CourseExportGradeAttribution[] = [
			{ authorizedStudentId: 1, evaluationId: 1, groupId: 10, grade: 10, revision: 1 },
			{ authorizedStudentId: 1, evaluationId: 2, groupId: 20, grade: 18, revision: 1 },
			{ authorizedStudentId: 1, evaluationId: 3, groupId: 20, grade: 20, revision: 1 },
			{ authorizedStudentId: 2, evaluationId: 1, groupId: 10, grade: 10, revision: 1 },
			{ authorizedStudentId: 2, evaluationId: 2, groupId: 10, grade: 10, revision: 1 },
			{ authorizedStudentId: 2, evaluationId: 3, groupId: 10, grade: 11, revision: 1 },
			{ authorizedStudentId: 3, evaluationId: 1, groupId: 10, grade: 0, revision: 1 },
			{ authorizedStudentId: 3, evaluationId: 2, groupId: 10, grade: 1, revision: 1 },
			{ authorizedStudentId: 3, evaluationId: 3, groupId: 10, grade: 0, revision: 1 },
			{ authorizedStudentId: 4, evaluationId: 1, groupId: 20, grade: 20, revision: 1 },
			{ authorizedStudentId: 4, evaluationId: 2, groupId: 20, grade: 20, revision: 1 },
			{ authorizedStudentId: 4, evaluationId: 3, groupId: 20, grade: 20, revision: 1 },
			{ authorizedStudentId: 5, evaluationId: 1, groupId: 20, grade: 12, revision: 1 },
			{ authorizedStudentId: 5, evaluationId: 2, groupId: 20, grade: 16, revision: 1 },
			{ authorizedStudentId: 5, evaluationId: 3, groupId: 20, grade: 14, revision: 1 },
			{ authorizedStudentId: 6, evaluationId: 1, groupId: 10, grade: 0, revision: 1 },
			{ authorizedStudentId: 6, evaluationId: 3, groupId: 10, grade: 18, revision: 1 },
		];

		const rows = buildCourseExportRows({
			evaluations,
			students,
			attributions,
		});
		const bufferA = renderCourseExportXlsxBuffer({ evaluations, rows });
		const bufferB = renderCourseExportXlsxBuffer({ evaluations, rows });

		const rowsA = parseXlsxRows(bufferA);
		const rowsB = parseXlsxRows(bufferB);

		expect(rowsA).toEqual(rowsB);
		expect(rowsA).toEqual([
			[
				"Nombre",
				"Correo",
				"T1",
				"T2",
				"T3",
				"Promedio base",
				"Saldo",
				"Puntos aplicados",
				"Excedente",
				"Promedio ajustado",
			],
			["Ana Margen y Excedente", "ana@example.test", 10, 18, 20, 16, 15, 12, 3, 20],
			["Beto Redondeo Final", "beto@example.test", 10, 10, 11, 31 / 3, 1, 1, 0, 10.67],
			["Camilo Cero y Negativo", "camilo@example.test", 0, 1, 0, 1 / 3, -3, -1, -2, 0],
			["Diana Limite 20", "diana@example.test", 20, 20, 20, 20, 4, 0, 4, 20],
			["Elena Saldo Cero", "elena@example.test", 12, 16, 14, 14, 0, 0, 0, 14],
			["Fabian Pendiente", "fabian@example.test", 0, null, 18, null, 5, null, null, null],
		]);
	});

	it("denies unauthenticated, student, and foreign-teacher downloads and serves repeatable XLSX headers", async () => {
		mockCreateClient.mockResolvedValue({
			auth: {
				getUser: vi.fn().mockResolvedValue({
					data: { user: null },
					error: null,
				}),
			},
		} as unknown as SupabaseClient);

		const unauthRes = await GET(new Request("http://localhost/api/export"), {
			params: Promise.resolve({ coursePublicId: COURSE_UUID }),
		});
		expect(unauthRes.status).toBe(401);
		expect(unauthRes.headers.get("Cache-Control")).toBe("no-store");

		mockCreateClient.mockResolvedValue({
			auth: {
				getUser: vi.fn().mockResolvedValue({
					data: { user: { id: TEACHER_UUID } },
					error: null,
				}),
			},
		} as unknown as SupabaseClient);

		mockLoadCourseExportForTeacher.mockResolvedValueOnce({
			ok: false,
			status: 403,
			error: "Solo el docente responsable puede exportar.",
		});

		const forbiddenRes = await GET(new Request("http://localhost/api/export"), {
			params: Promise.resolve({ coursePublicId: COURSE_UUID }),
		});
		expect(forbiddenRes.status).toBe(403);
		expect(forbiddenRes.headers.get("Cache-Control")).toBe("no-store");

		const evaluations: CourseExportEvaluation[] = [
			{ id: 1, name: "T1", position: 1, performedAt: "2026-11-01T15:00:00Z" },
			{ id: 2, name: "T2", position: 2, performedAt: "2026-11-08T15:00:00Z" },
		];
		const students: CourseExportStudent[] = [
			{
				authorizedStudentId: 1,
				fullName: "Ana",
				email: "ana@example.test",
				status: "active",
				movements: [{ points: 15, isVoided: false }],
			},
		];
		const attributions: CourseExportGradeAttribution[] = [
			{ authorizedStudentId: 1, evaluationId: 1, groupId: 10, grade: 10, revision: 1 },
			{ authorizedStudentId: 1, evaluationId: 2, groupId: 20, grade: 18, revision: 1 },
		];
		const xlsxBuffer = renderCourseExportXlsxBuffer({
			evaluations,
			rows: buildCourseExportRows({ evaluations, students, attributions }),
		});

		mockLoadCourseExportForTeacher.mockResolvedValue({
			ok: true,
			status: 200,
			filename: "Resultados_QA_2026-12-01.xlsx",
			buffer: xlsxBuffer,
			rowCount: 1,
			evaluationCount: 2,
		});

		const okRes1 = await GET(new Request("http://localhost/api/export"), {
			params: Promise.resolve({ coursePublicId: COURSE_UUID }),
		});
		const okRes2 = await GET(new Request("http://localhost/api/export"), {
			params: Promise.resolve({ coursePublicId: COURSE_UUID }),
		});

		expect(okRes1.status).toBe(200);
		expect(okRes2.status).toBe(200);
		expect(okRes1.headers.get("Content-Type")).toBe(
			"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
		);
		expect(okRes1.headers.get("Content-Disposition")).toBe(
			'attachment; filename="Resultados_QA_2026-12-01.xlsx"',
		);
		expect(okRes1.headers.get("Cache-Control")).toBe("no-store");
		expect(okRes1.headers.get("X-Content-Type-Options")).toBe("nosniff");

		const parsed1 = parseXlsxRows(Buffer.from(await okRes1.arrayBuffer()));
		const parsed2 = parseXlsxRows(Buffer.from(await okRes2.arrayBuffer()));
		expect(parsed1).toEqual(parsed2);
		expect(parsed1[1]).toEqual([
			"Ana",
			"ana@example.test",
			10,
			18,
			14,
			15,
			12,
			3,
			20,
		]);
	});
});
