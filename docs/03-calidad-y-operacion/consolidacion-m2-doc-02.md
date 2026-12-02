# Consolidación documental de M2 — DOC-02 #48

Esta síntesis reúne la evidencia registrada en el repositorio hasta `develop` @ `764bb49` sobre el registro de notas grupales, puntos individuales, consulta estudiantil, recuperación de guardados y controles transversales de M2. No constituye una nueva demostración ni una aceptación del hito. El [caso vigente](../01-definicion/caso-evaluacion-grupal.md), el [estado actual](estado-actual.md) y el [registro detallado de evaluación](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md) prevalecen sobre una lectura aislada de este resumen. El [inventario BASE-01](inventario-capacidades-base-01.md) es un corte histórico de inspección estática hasta la migración `0029`, no una certificación del sistema actual.

## Síntesis para el informe

El hito M2 aborda el registro y consulta de resultados académicos grupales e individuales. En el frente docente, se implementó el registro y la corrección explicable de notas grupales en escala `0–20` (hasta dos decimales, con distinción explícita entre celda vacía `Pendiente` y calificación cero `0`), conservando historial de revisiones, motivo obligatorio, responsable y marca de tiempo, y bloqueando la edición de notas legacy sin destinatarios verificables (`revision = 0`). Tras las simplificaciones de `EVA-07`, la creación de evaluaciones fechadas es transaccional (`0061`) y una nota nueva captura a los integrantes activos y autorizados del grupo vigente al confirmar el guardado (`0062`–`0063`). Para puntos individuales, se consolidaron movimientos enteros con saldo derivado y anulación no destructiva auditada (`0040`, `0043`), excluyendo anulados del saldo y de la exportación sin alterar notas grupales ni registros de terceros.

En el frente estudiantil, la consulta se habilitó mediante una RPC dedicada (`list_student_group_grades` en `0048`) sin restaurar lectura amplia por grupo actual ni exponer acceso directo a la tabla de notas (`0029` conservada). El panel `/student` mantiene separadas las *Notas grupales* de los *Puntos*, etiqueta explícitamente `Calificada · Nota base` (incluido `0`) frente a `Pendiente`, e informa el grupo histórico asociado a la nota. La resiliencia de guardados y reintentos (`EVA-07`) coordina en servidor y almacenamiento de navegador las operaciones de grupos (`0056`), notas (`0055_group_grade_safe_replay.sql`, `0060`) y puntos (`0042`, `0057`, `0059`), evitando duplicar escrituras ante cortes de red o respuestas perdidas. Finalmente, `QA-01` reforzó el contraste WCAG AA, foco en diálogos (`EvaluationManagerDialog`), tamaños mínimos de interacción (`>= 24×24 px`) y diseño adaptable. Estos resultados proceden de suites SQL, pruebas unitarias y ejecuciones locales en navegador con datos sintéticos; no equivalen a certificación productiva ni acreditan aceptación integral de M2 mientras `EVA-06 #29` carezca de registro dedicado.

## Recorridos y evidencias consolidadas de M2

Los resultados siguientes fueron **registrados anteriormente** en las fuentes enlazadas; esta consolidación no repite esas ejecuciones.

| Issue | Contraste, recorridos y evidencia registrada | Límites y pendientes |
| --- | --- | --- |
| [EVA-01 #24](../backlog/03-registro-y-consulta.md#eva-01--registrar-y-corregir-una-nota-por-grupo-y-evaluación) | La migración `0046` centraliza `save_group_grade`, conserva destinatarios y audita correcciones (`revision > 0`). En la [evidencia de EVA-01](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#eva-01-24--registro-y-corrección-de-notas-grupales) pasaron instalación limpia, actualización desde `0045`, suite SQL regular, bloqueo ante revisión obsoleta, recorrido docente en Chromium local y revisión de PR #65. | Las notas legacy (`revision = 0`) permanecen bloqueadas; `test:db --pending` conservaba fallos de adaptadores previos. Despliegue coordinado pendiente; criterio de captura modificado luego por `0062`–`0063` en `EVA-07`; sin evaluación formal de usabilidad ni revisión independiente cerrada. |
| [EVA-02 #25](../backlog/03-registro-y-consulta.md#eva-02--verificar-puntos-individuales-y-corrección-no-destructiva) | Las migraciones `0040`, `0042` y `0043` conservan anulaciones con autor, fecha y motivo obligatorio en la RPC con contexto, manteniendo saldo derivado y replay seguro. Pasaron 5 suites SQL (incluidas `eva_02_point_audit.sql` y `eva_02_point_replay.sql` ampliada en `EVA-07`), `typecheck`, `lint` y pruebas unitarias. | Pendiente detallar y ejecutar el recorrido visual docente tras `0042`–`0043` (fallo de red, remount y reintento); la anulación seguida de ajuste no vincula ambos registros como reemplazo; `BASE-06 #15` figura cerrada en GitHub pero pendiente de sincronizar localmente. |
| [EVA-03 #26](../backlog/03-registro-y-consulta.md#eva-03--completar-la-matriz-docente-de-notas-y-pendientes) | En `/teacher/grades` (reutilizando `0044`–`0046`) se integraron [`grade-matrix.ts`](../../portfolio-coursse/lib/teacher/grade-matrix.ts), filtro por evaluación, progreso en vivo, fechas `America/Lima`, estados textuales, bloqueo `inFlightRef`, conservación de borradores y descarga matricial `.xlsx`. En la [evidencia de EVA-03](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#eva-03-26--matriz-docente-de-notas-y-pendientes) pasaron 31 pruebas Vitest (`5` en `grade-matrix.test.ts`), `lint`, `typecheck`, `build` y recorridos `E1–E16` en Chrome (`1280×800`, `375×812` y teclado). | Pendiente revisión independiente de R4 (`@fabrizio25504`) en PR; comprobación visual posterior a los ajustes de reconciliación por celda de `EVA-07` también pendiente. |
| [EVA-04 #27](../backlog/03-registro-y-consulta.md#eva-04--autorizar-consultas-por-participación-histórica-y-titularidad) | La migración `0048` (`list_student_group_grades`) habilita lectura estudiantil por matrícula autorizada, notas confirmadas y pendientes en actividades fechadas, preservando titularidad de puntos y aislamiento de `0029`. En la [evidencia de EVA-04](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#eva-04-27--consulta-estudiantil-de-resultados) pasaron instalación limpia, actualización desde `0046`, suite SQL regular, prueba HTTP PostgREST, `lint`, `typecheck` y 26 unitarias. | Pendiente revisión independiente; la consulta de actividades pendientes conserva lógica histórica previa frente al cambio `0062`–`0063` de `EVA-07` (alineación pendiente en `EVA-04 #27`). |
| [EVA-05 #28](../backlog/03-registro-y-consulta.md#eva-05--mostrar-notas-y-puntos-propios-en-el-panel-del-alumno) | En [`get-dashboard.ts`](../../portfolio-coursse/lib/student/get-dashboard.ts) y [`student-course-card.tsx`](../../portfolio-coursse/components/student-portal/student-course-card.tsx) se integró *Notas grupales* separada de *Puntos*, distinguiendo `0` de `Pendiente` y aislando `gradesError`. El [avance local de EVA-05](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#avance-local-de-issues-desbloqueadas-grp-03-20-eva-05-28-exp-02-39-rec-01-31) registra 5 pruebas en `get-student-dashboard.test.ts`, `lint`, `typecheck` y `build`. | En `EVA-05` quedó pendiente el recorrido visual en navegador y revisión independiente; posteriormente su visualización integrada en `/student` fue cubierta en Chrome dentro de `REC-04` (`C1–C14`) y `QA-01` (`Q-E07`). |
| [EVA-06 #29](../backlog/03-registro-y-consulta.md#eva-06--comprobar-registro-y-consulta-de-extremo-a-extremo) | En el [registro de evaluación](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#estado-por-issue-de-r4) consta únicamente una nota inicial de R4 del 2026-10-24 (`Registro 0/20, pendiente ≠ 0 y corrección de puntos: PASS`) anterior a `EVA-03`, `EVA-04`, `EVA-05` y `EVA-07`. | **Carece de registro de ejecución dedicado en el árbol local** para el recorrido integrado completo de M2 tras la implementación final; impide declarar aceptado M2 de extremo a extremo. |
| [EVA-07 #30](../backlog/03-registro-y-consulta.md#eva-07--integrar-recuperación-de-guardados-sin-duplicación) | Migraciones `0055_group_grade_safe_replay.sql`, `0056`–`0057`, `0059`–`0063`: coordinación en servidor de grupos, notas y puntos, creación transaccional de evaluaciones fechadas (`0061`), simplificación de diálogo de puntos y captura de destinatarios vigentes (`0062`–`0063`). Pasaron carreras SQL, `eva_07_effective_permissions.sql`, PostgREST (`eva_07_postgrest.py`), `10/10` escenarios en [evidencia servidor–Supabase](../../portfolio-coursse/tests/e2e/support/eva07-server-fault-evidence.md), `11/11` E2E de puntos (`17/18` en bloque completo) y suites unitarias/SQL tras `0062`–`0063`. | Pendientes: instalación limpia con `0059`–`0063`, despliegue coordinado, pestañas antiguas, dispositivos físicos, comprobación visual de reconciliación por celda, carrera automatizada de revocación de puntos, vía administrativa para intentos retenidos tras revocación de rol, reejecución E2E posterior a `0062`–`0063` y fallo observado (`17/18`) en una aserción E2E de notas. |
| [QA-01 #42](../backlog/06-calidad-y-cierre.md#qa-01--revisar-accesibilidad-y-claridad-de-los-recorridos-integrados) *(aporte transversal M2)* | Sin nuevas migraciones SQL; aplicó correcciones `Q1`–`Q10` sobre las vistas M2 (`/teacher/grades`, `/teacher/points`, `/student`) y transversales. En la [evidencia de QA-01](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#qa-01-42--accesibilidad-y-claridad-de-los-recorridos-integrados) pasaron `wcag-contrast.test.ts` (`5/5`), Vitest (`17` archivos / `90` pruebas) y Playwright [`qa-01-integrated-accessibility.spec.ts`](../../portfolio-coursse/tests/e2e/qa-01-integrated-accessibility.spec.ts) (`16/16`, `Q-E01`–`Q-E18` en `1280×800` y `375×812`). | No declara conformidad total WCAG 2.2 AA (no sustituye lectores de pantalla reales, dispositivos físicos, contraste forzado del SO ni zoom 400 %). Pendiente revisión independiente de R4 (`@fabrizio25504`). |

## Representación de pantallas y cambios respecto a lo previsto

Las siguientes representaciones textuales reflejan los componentes implementados en `develop` @ `764bb49` en formato equivalente al prototipo `P-01` ([anexo C](../../development/09-anexos.md#anexo-c-prototipo-documental-p-01)), usando únicamente datos sintéticos ilustrativos.

### Matriz docente de notas (`/teacher/grades`)

```text
CALIFICACIONES — [Curso sintético]                               [Periodo]
[Selector de curso]            [Exportar curso (.xlsx)]  [Gestionar Evaluaciones]

Progreso del curso: 2 calificados · 2 pendientes (1 sin fecha) (1 bloqueadas)
Las notas confirmadas quedan visibles de inmediato para sus participantes históricos.
Celda vacía indica pendiente (≠ 0).                              [Exportar matriz por grupo (.xlsx)]
Filtros: (Todas (3))  (T1)  (T2)  (T3)

Grupo / Integrantes actuales | T1 (1/2)             | T2 (1/2)              | T3 (0/2)
                             | 18 nov. 2026, 10:00  | 20 nov. 2026, 10:00   | Sin fecha de realización
-----------------------------+----------------------+-----------------------+--------------------------
Grupo 1                      | [ 16 ] Calificada    | [ — ] Pendiente       | [ — ] Sin fecha
Integrante A, Integrante B   | > Destinatarios      | (al editar: Guardar / | Registra la fecha de la
                             |   guardados (2)      |  Descartar; si hay    | actividad antes de
                             |                      |  intento pendiente:   | calificar.
                             |                      |  Confirmar / reintentar
                             |                      |  / Abandonar intento) |
-----------------------------+----------------------+-----------------------+--------------------------
Grupo 2                      | [ 14 ] Bloqueada ·   | [ 0 ] Corregida ·     | [ — ] Sin fecha
Integrante C                 |   sin verificar      |   rev. 2              |
                             | (readOnly, legacy)   | > Destinatarios       |
                             |                      |   guardados (1)       |

Diálogo modal (<dialog>) — Gestionar Evaluaciones (con trampa de foco Tab/Shift+Tab y Esc):
  Nombre de la nueva evaluación: [__________] [Añadir]
  [ ] Registrar una actividad anterior (si se marca: fecha/hora local; si no, instante del servidor)
  Lista de evaluaciones: T1 (Realización: ... · Corregir fecha), T3 ([Eliminar] si no tiene fecha)

Diálogo modal (<dialog>) — Corregir nota confirmada (obligatorio al cambiar una nota existente):
  Grupo 2 · T2 | Nota al iniciar la corrección: 15 · Nueva nota: 0
  Motivo de la corrección (* obligatorio, máx. 1000 caracteres): [_______________________]
  [Cancelar]  [Volver a la celda (si hubo error)]  [Confirmar corrección]
```

### Puntos individuales docentes (`/teacher/points`)

```text
PUNTOS — [Curso sintético]                                       [Periodo]
Registra ajustes y consulta el saldo derivado de cada alumno autorizado.

Filtrar por nombre: [Escribe un nombre…]                         [Exportar puntos]

Alumno                           | Saldo | Movimientos
---------------------------------+-------+-------------------
Alumno Sintético 1 (a1@example)  |    +2 | [Ver movimientos]
Alumno Sintético 2 (a2@example)  |     0 | [Ver movimientos]

Diálogo modal (<dialog>) — [Ver movimientos]:
  Alumno Sintético 1 · a1@example.test · Saldo actual: +2                     [×]
  [Alerta role="alert" si hay registro pendiente o error, con botón: Descartar intento pendiente]

  REGISTRAR MOVIMIENTO
  Puntos: [ Ej. +2 ]   Motivo opcional: [ Participación v ]   [Registrar movimiento / Continuar registro]

  HISTORIAL (2 movimientos)
  Los movimientos anulados se conservan en el historial, pero no cuentan en el saldo ni en la exportación.
  - Participación · 20 nov. 2026 · +2                        [Anular (>= 24×24 px)]
  - Anulado · no cuenta en el saldo · Actividad · ~~+3~~
    Fecha de anulación / Responsable (ID) / Motivo de anulación
```

### Panel del alumno (`/student` — secciones *Notas grupales* y *Puntos*)

```text
[PERIODO] — [Curso sintético]                                    Saldo: +2
Grupo actual: Grupo 2 [Confirmado]   |   Movimientos: 2
(Selección de grupo GRP-04: ventana Abierta/Cerrada/Programada/Sin configurar y cupos)

NOTAS GRUPALES
Notas grupales base confirmadas según el grupo con el que participaste
(los puntos individuales se consultan aparte).
- T1 · Realizada: 18 nov. 2026 · Grupo de la actividad: Grupo 1 [Grupo histórico (actual: Grupo 2)]
  16.00  [Calificada · Nota base]        [Presentar reclamo] / [Reclamo: Pendiente · por Tú]
- T2 · Realizada: 20 nov. 2026 · Grupo de la actividad: Grupo 2
  0.00   [Calificada · Nota base]        [Presentar reclamo]
- T3 · Realizada: 22 nov. 2026 · Grupo de la actividad: Grupo 2
  [Pendiente]                            [Presentar reclamo]

PUNTOS
> Ver historial de puntos (2)
  - Participación · 20 nov. 2026 · +2    [Presentar reclamo] / [Reclamo: En revisión]

RECLAMOS (seguimiento agrupado en la misma tarjeta; REC-04)
```

### Qué cambió respecto a lo previsto (`P1`/`P2` y caso vigente)

| Aspecto | Previsto originalmente (`P1`/`P2` / `caso-evaluacion-grupal.md`) | Estado implementado (`develop` @ `764bb49`) y motivo |
| --- | --- | --- |
| **Captura de destinatarios al guardar nota (`0062`–`0063`)** | Capturar destinatarios según la pertenencia histórica en la fecha de realización de la actividad (`0044`, `0046` y `caso-evaluacion-grupal.md`). | Una nota grupal nueva captura a los integrantes activos y autorizados del **grupo vigente al confirmar el guardado** (manteniendo correcciones sobre sus destinatarios ya capturados). **Desalineación abierta:** la consulta de pendientes (`EVA-04`) y los reclamos (`REC-02`) conservan lógica histórica pendiente de alinear. |
| **Evaluaciones fechadas y matriz docente (`0061`, `EVA-03`, `EVA-07`, `QA-01`)** | Tabla simple con botones `[Guardar nota]` y `[Revisar correcciones]` (`P1`). | Se añadió creación transaccional de evaluaciones fechadas (`0061`), filtro por evaluación, progreso en vivo, badges textuales (`Pendiente`, `Calificada`, `Corregida · rev. N`, `Bloqueada · sin verificar`, `Sin fecha`), botones por celda (`Guardar`, `Descartar`, `Confirmar / reintentar`, `Abandonar intento`, `Reintentar recuperación`, `Comprobar comprobante`), exportación matricial y descarga por curso (`EXP-03`), más `<dialog>` nativo con focus trap en `EvaluationManagerDialog` (`QA-01`). |
| **Simplificación del diálogo de puntos (`EVA-07`, `QA-01`)** | En `EVA-07` se ensayó exposición de comprobante JSON y pasos manuales de preparación/reconocimiento; en `EVA-02` anulaciones auditadas sin requisito explícito de objetivo mínimo. | Se ocultó el comprobante JSON y los pasos manuales normales: el docente registra en un clic (`Registrar movimiento`) con coordinación interna (`0057`, `0059`), y ante un intento pendiente puede recuperarlo (`Continuar registro`) o descartarlo (`Descartar intento pendiente`). El botón «Anular» incorporó `min-h-8` (`>= 24×24 px`, `QA-01`). |
| **Panel del alumno `/student` (`EVA-05`, `QA-01`, `GRP-04`, `REC-04`)** | En `P2`, tabla separada de resultados y puntos con columna de revisión. | Tarjeta unificada por curso (`StudentCourseCard`) que integra grupo vigente (`GRP-04`), sección *Notas grupales* con etiqueta explícita `Calificada · Nota base` (incluido `0`) frente a `Pendiente` y badge `Grupo histórico (actual: ...)` (`EVA-05`/`QA-01`), sección separada *Puntos* colapsable y sección *Reclamos* (`REC-04`). |

## Fallos, bloqueos y preparación ya adelantada de M3

### Fallos y bloqueos abiertos en `develop` (`764bb49`)

1. **Ausencia de registro local dedicado para `EVA-06 #29`:** no existe sección en `evaluacion.md` ni acta de ejecución integral M2 tras la integración de `EVA-03`, `EVA-04`, `EVA-05` y `EVA-07`, lo que mantiene abierto el bloqueo formal de cierre de M2.
2. **Desalineación académica por `0062`–`0063`:** al capturar integrantes del grupo vigente en el momento de confirmar una nota nueva, `0062`–`0063` difiere de la regla del [caso vigente](../01-definicion/caso-evaluacion-grupal.md#organización-de-grupos-y-atribución) (fecha de realización de la actividad) y de la lógica histórica aún usada en consulta de pendientes (`EVA-04 #27`) y reclamos (`REC-02 #32`). Requiere decisión explícita de equipo y alineación en esas issues.
3. **Colisión y salto en numeración de migraciones SQL:** en [`portfolio-coursse/supabase/migrations/`](../../portfolio-coursse/supabase/migrations/) coexisten dos migraciones con prefijo `0055` (`0055_group_grade_safe_replay.sql` de PR #76 y `0055_revoke_claims_write_privileges.sql` de PR #75) y un salto `0057` → `0059` (sin `0058_*.sql`). Requiere revisión de R3/R1 y validación en instalación limpia (`supabase db reset --local`).
4. **Pendientes de `EVA-07 #30`:** falta validar instalación limpia con `0059`–`0063`, despliegue coordinado de `0056`/`0057`/`0059`–`0060` (las RPC anteriores dejaron de aceptar escrituras nuevas), pestañas antiguas, recuperación entre dispositivos físicos, verificación visual de reconciliación por celda, automatización de carrera de revocación de puntos, mecanismo administrativo ante revocación de acceso con intentos retenidos, y reejecución E2E posterior a `0062`–`0063` (además del fallo `17/18` observado en una aserción previa de notas).
5. **Pendientes de `EVA-02 #25` y `GRP-03 #20`:** falta el recorrido visual docente en `EVA-02 #25` tras `0042`–`0043` (fallo de red, remount y reintento), la sincronización documental de `BASE-06 #15`, y la prueba real de carrera en dos sesiones por el último cupo (`GRP-03 #20` / `GRP-05 #22`).
6. **Fricciones operativas de entorno y artefactos en PR:** `grp_06_concurrency.sh` presenta fin de línea CRLF que provoca fallo de `grp_06_activity_participants.sql` en Windows (`evaluacion.md` L805); en `EXP-04` (PR #75) fallaron `next build` y `playwright install chromium` por memoria virtual en un equipo Windows (los recorridos en navegador ya contaban con ejecución en `QA-01` PR #74); y el PR #76 incluyó archivos generados `playwright-report/index.html` y `test-results/.last-run.json`.

### Preparación adelantada de M3 (y M4) ya integrada en `develop` (`764bb49`)

La consolidación semanal formal de estos avances corresponde a [DOC-03 #49](../backlog/07-documentacion-y-entrega.md#doc-03--consolidar-documentación-y-revisión-de-m3) (M3) y [DOC-04 #50](../backlog/07-documentacion-y-entrega.md#doc-04--consolidar-resultados-y-documentación-de-m4) (M4); aquí solo se inventaría lo ya integrado en `develop` (`764bb49`):

| Bloque integrado | Evidencia y migraciones presentes en `develop` | Pendientes propios de M3 / M4 |
| --- | --- | --- |
| `REC-01`–`REC-07` *(M3, PR #70/#71/#73/#75)* | Migraciones `0050`, `0052`–`0054` y `0055_revoke_claims_write_privileges.sql`; bandeja `/teacher/claims` (`REC-05`), panel en `/student` (`REC-04`), aviso técnico SMTP (`REC-06`), pruebas unitarias y suites SQL `rec_01`–`rec_06` aprobadas en Docker local (`PASS` en PR #75). | Revisiones independientes en PR, envío SMTP real fuera de pruebas simuladas y cierre formal en `REC-07 #37` / `DOC-03 #49`. |
| `EXP-01`–`EXP-04` *(M1/M3, PR #70/#71/#75)* | Migración `0051_course_export_historical_data.sql`, cálculo puro [`adjusted-average.ts`](../../portfolio-coursse/lib/export/adjusted-average.ts), endpoint `/api/teacher/courses/[coursePublicId]/export`, botón [`CourseExportButton`](../../portfolio-coursse/components/teacher/grades/course-export-button.tsx), suite SQL `exp_03_course_export.sql` (`PASS EXP-03`) y matriz [`exp-04-qa-matrix.test.ts`](../../portfolio-coursse/tests/unit/exp-04-qa-matrix.test.ts) (`2/2`). | Revisiones independientes en PR, validación tras resolución de `0062`–`0063` y consolidación en `DOC-03 #49`. |
| `QA-03 #44` *(M4, PR #71)* | Guía [`operacion-y-demostracion.md`](operacion-y-demostracion.md) y verificación [`demo-readiness.mjs`](../../portfolio-coursse/scripts/demo-readiness.mjs) (`pnpm demo:check` aprobado con 54 migraciones previas a PR #75/#76). | Reproducción completa del guion de 7 etapas por otro integrante con Docker activo y revisión de R1 (`@NickSalA`). |
| `QA-01 #42` *(M4, PR #74)* | Correcciones `Q1`–`Q10`, [`wcag-contrast.ts`](../../portfolio-coursse/lib/quality/wcag-contrast.ts) (`5/5`) y suite E2E [`qa-01-integrated-accessibility.spec.ts`](../../portfolio-coursse/tests/e2e/qa-01-integrated-accessibility.spec.ts) (`16/16` en Chrome local, incluyendo `/teacher/claims` y descarga `.xlsx`). | Revisión independiente de R4 (`@fabrizio25504`), actualización frente a `0055`–`0063` y consolidación en `QA-04 #45` / `DOC-04 #50`. |

## Demostración, aportes y estado de la consolidación

- **Demostración:** existen recorridos locales documentados por módulo (`EVA-01`, `EVA-03`, `EVA-07` y `QA-01`), pero **no consta acta de una demostración integral formal de M2** ni registro de ejecución dedicado para `EVA-06 #29`. No se ejecutó una demostración nueva para redactar `DOC-02`.
- **Aportes:** las fichas de backlog y el registro de evaluación identifican responsables y evidencias por issue, pero **no consta recopilación confirmada de aportes de los cinco integrantes** para esta consolidación ni revisión independiente de R1 (`@NickSalA`).
- **Estado de la consolidación:** se consolidó la documentación local de M2 sin exponer datos académicos reales ni credenciales, dejando explícitos los cambios de pantalla, el desvío `0062`–`0063`, la colisión `0055_*` y la preparación adelantada de M3/M4. Hasta contar con aportes confirmados de los cinco integrantes, constancia de demostración integral / `EVA-06 #29` y revisión de R1 (`@NickSalA`), no corresponde declarar aceptada `DOC-02 #48` ni marcar sus casillas de cierre. El seguimiento se actualizó **únicamente en archivos locales** (no se modificó ni verificó GitHub).
