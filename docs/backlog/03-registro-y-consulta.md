# Backlog 03 — Registro y consulta de resultados

> Convenciones e índices: [README](README.md). Alcance: [caso](../01-definicion/caso-evaluacion-grupal.md). Hito principal: [M2](../04-gestion/milestones.md). Se preserva el código que supere la verificación; no se considera suficiente el guardado o la pantalla sin probar sus permisos y destinatarios.

### EVA-01 · Registrar y corregir una nota por grupo y evaluación

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#4-registro-corrección-y-consulta-de-notas). Conservar rango 0–20, unicidad y RLS de mismo curso; el upsert actual sobrescribe nota/feedback sin versiones ni autor/motivo de corrección. Mantener participantes originales y revisar borrados destructivos.

**Rol:** R3 · **Revisor:** R4 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Bloqueado por:** GRP-06, BASE-03

**GitHub:** [#24](https://github.com/NickSalA/portfolio-course/issues/24) · **Asignado:** @MathiMomos · **Revisión propuesta:** @fabrizio25504

- [ ] Verificar nota única por grupo/evaluación y coincidencia de curso y docente.
- [ ] Admitir 0–20 y distinguir nota pendiente de cero explícito.
- [ ] Conservar valor anterior/nuevo, responsable y momento de las correcciones confirmadas.
- [ ] Mantener destinatarios históricos de la actividad cuando cambie la nota.

**Aceptación:** la nota grupal se registra una vez y corresponde a los participantes; valor inválido, curso ajeno o corrección no autorizada no deja un cambio aceptado.

**Documentación:** reglas de registro/corrección y evidencia de límites y permisos.

**Seguimiento local de EVA-01.** La migración `0046` centraliza el guardado, conserva los participantes originales y audita las correcciones. Pasaron la actualización desde `0045`, una instalación limpia, la suite SQL regular y el recorrido docente sintético. Las notas antiguas con destinatarios desconocidos se mantienen visibles y bloqueadas para edición. La consulta estudiantil queda en EVA-04 #27 y la exportación histórica en EXP-03 #40. La aceptación queda pendiente de revisión independiente. Este registro actualiza solo la ficha local. [Evidencia de EVA-01](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#eva-01-24--registro-y-corrección-de-notas-grupales)

### EVA-02 · Verificar puntos individuales y corrección no destructiva

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#5-puntos-y-correcciones). Conservar saldo derivado y anulación autorizada; completar trazabilidad de anulación/reemplazo y comprobar titularidad/contexto. Los anulados se ocultan de los historiales revisados.

**Rol:** R1 · **Revisor:** R3 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Dependencia:** BASE-06 (issue #15 cerrada en GitHub; seguimiento local pendiente de sincronizar)

**GitHub:** [#25](https://github.com/NickSalA/portfolio-course/issues/25) · **Asignado:** @NickSalA · **Revisión propuesta:** @MathiMomos

- [ ] Revisar asignación de puntos, destinatario y consulta del historial existentes.
- [ ] Mantener saldo derivado y corrección por anulación o ajuste que preserve el original.
- [ ] Probar que registrar puntos no modifica notas grupales ni resultados de otros alumnos.

**Aceptación:** el docente gestiona movimientos de sus alumnos y corrige sin borrado de historia; exportar no se introduce como una operación que descuente saldo.

**Documentación y contraste local:** la migración `0040` (probada previamente con el número `0037`) conserva el movimiento anulado y registra responsable, fecha y motivo cuando están disponibles; los movimientos antiguos no permiten reconstruir esos datos. El historial docente identifica anulaciones; el saldo y la exportación incluyen solo movimientos no anulados. La anulación seguida de un ajuste conserva ambos movimientos, pero no los vincula como reemplazo. Las acciones contrastan curso y periodo con el recurso. La recuperación integral de reintentos entre sesiones y dispositivos sigue en EVA-07; la consulta estudiantil y su recorrido corresponden a EVA-04–06, y las decisiones de cálculo a EXP-01.

**Evidencia:** el usuario ejecutó `DOCKER_HOST=unix:///run/docker.sock pnpm test:db` en la instancia local con la migración `0037` aplicada. Pasaron las cinco suites, incluidos `current_capabilities.sql` y `eva_02_point_audit.sql`: los escenarios comprueban titularidad, contexto, anulación y no interferencia con notas y movimientos ajenos; los datos sintéticos se revierten. El usuario informó que la suite volvió a pasar tras aplicar `0038`, que el recorrido propuesto funciona y que el estudiante puede ver los puntos actualizados; no detalló los resultados de cada paso visual. También pasaron `pnpm typecheck`, `pnpm test` (13 pruebas) y `pnpm lint` en la revisión de implementación.

**Seguimiento local de revisión:** la migración `0043` exige motivo no blanco en la RPC con contexto, conservando la RPC legacy sin motivo; la acción de servidor también lo valida y registra fallos de registro. Se ampliaron los escenarios SQL para motivos vacíos y compatibilidad legacy. Se aplicaron las migraciones `0042` y `0043` y pasó `DOCKER_HOST=unix:///run/docker.sock pnpm test:db`; también pasaron `pnpm typecheck`, `pnpm lint` y `pnpm test` (13 pruebas). Pendiente el recorrido visual docente de estos cambios (EVA-02 #25); siguen pendientes la vinculación de reemplazos y los recorridos/exportación indicados abajo. No se ha actualizado GitHub ni se declara aceptación funcional.

**Revisión de reintentos (comentarios 1 y 3):** la UI conserva el UUID y los datos pendientes en `sessionStorage`, por docente, periodo, curso y alumno; al encontrar el movimiento coincidente en el historial lo descarta. Un cambio de contenido exige descartar explícitamente el intento, con aviso de posible duplicación. La migración nueva `0042` mantiene RLS y solo acepta replay con el mismo contenido, creador, autorización activa y contexto autorizado. Esto aborda el antecedente de conflicto semántico de BASE-01 en esta RPC; la recuperación integral sigue en EVA-07 (#30), incluida la recuperación entre pestañas/dispositivos o después de cerrar la sesión del navegador. Se añadieron escenarios SQL propios que pasaron con la suite de base de datos tras aplicar las migraciones. Quedan pendientes los recorridos visuales, incluidos fallo de red, remount y reintento (EVA-02 #25); no se declara aceptación ni se actualizó GitHub.

**Condición de la ejecución y pendientes:** la primera ejecución de la suite completa falló en BASE-05 porque `anon` tenía permisos directos de ejecución en tres RPC de importación. El usuario recibió instrucciones para revocarlos manualmente y la ejecución posterior pasó; la salida compartida no incluye el resultado de los `REVOKE`. La migración `0041` versiona la revocación explícita. Con autorización del usuario se reconstruyó la base local y se aplicó la secuencia completa, incluidas `0040` y `0041`; después pasó `pnpm test:db`. Esto no verifica otras instalaciones para BASE-05. No se debe asumir que otras bases estén corregidas. Quedan pendientes detallar la evidencia de cada paso del recorrido docente y confirmar la exportación repetida sin mutación (EVA-06/EXP-04). BASE-06 #15 figura cerrada en GitHub; su ficha local aún figura en Backlog y requiere sincronización. No se declara aceptada EVA-02 ni se ha actualizado la issue de GitHub.

### EVA-03 · Completar la matriz docente de notas y pendientes

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#interfaces-y-recorrido-visible). Existe /teacher/grades con entrada «Notas» y tabla de consulta/edición; no hay evidencia visual ni vista independiente de solo consulta identificada. Reutilizarla y comprobar guardado por pérdida de foco, confirmación, fallo, pendientes/cero y participantes históricos.

**Rol:** R2 · **Revisor:** R4 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Bloqueado por:** EVA-01, BASE-07

**GitHub:** [#26](https://github.com/NickSalA/portfolio-course/issues/26) · **Asignado:** @RobertoPizarro · **Revisión propuesta:** @fabrizio25504

- [ ] Presentar curso, actividad y grupos/participantes correspondientes.
- [ ] Mostrar nota guardada, corrección y pendiente sin confundir vacío con cero.
- [ ] Informar progreso, confirmación y error; evitar doble envío accidental y conservar entradas ante un fallo.

**Aceptación:** el docente registra una calificación por grupo sin buscar a cada alumno; la interfaz no anuncia éxito antes de confirmar ni exige publicar después.

**Documentación:** prototipo y recorrido docente actualizados.

**Seguimiento local de implementación:** completada la matriz docente en `/teacher/grades` reutilizando sin nuevas migraciones SQL las RPC de `0044`–`0046` (`Opción A`). Se incorporaron [`lib/teacher/grade-matrix.ts`](../../portfolio-coursse/lib/teacher/grade-matrix.ts), `app/teacher/grades/loading.tsx`, filtrado de integrantes actuales `active` y envío de `participantsByEvaluation` + `studentNames` en [`page.tsx`](../../portfolio-coursse/app/teacher/grades/page.tsx), validación unificada en [`actions.ts`](../../portfolio-coursse/app/teacher/grades/actions.ts), estados textuales neutros (`Pendiente`, `Calificada`, `Corregida · rev. N`, `Bloqueada · sin verificar`, `Sin fecha`, `Padrón por verificar`), fechas `America/Lima`, filtro de evaluaciones, resumen de progreso, destinatarios previstos y confirmados tras `router.refresh()`, bloqueo por celda `inFlightRef`, conservación de borradores y motivos en errores/conflictos con botones explícitos de recuperación, exportación local `.xlsx` con celdas vacías `""` en pendientes y mejoras de accesibilidad (`role="dialog"`, `Esc`, fechas Lima) en `EvaluationManagerDialog`.

**Evidencia y pendientes:** pasaron `pnpm lint`, `pnpm typecheck`, `pnpm test` (`8` archivos / `31` pruebas, incluidas `5` en [`grade-matrix.test.ts`](../../portfolio-coursse/tests/unit/grade-matrix.test.ts)), `pnpm build` y los recorridos `E1–E16` en navegador local (`Chrome`, `1280×800`, `375×812` y teclado) con datos sintéticos `@example.test`. Detalle en [evaluacion.md](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#eva-03-26--matriz-docente-de-notas-y-pendientes). Pendiente de revisión independiente de R4 (`@fabrizio25504`) en PR y continuación en `EVA-06 #29`; siguen fuera de alcance `EVA-04`, `EVA-05`, `EVA-07`, `EXP-03` y `QA-01`. Este seguimiento se actualizó solo localmente, no en GitHub.

### EVA-04 · Autorizar consultas por participación histórica y titularidad

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#4-registro-corrección-y-consulta-de-notas). 0029 bloquea lectura estudiantil; no restaurar la política de 0028 basada en grupo actual. Diseñar acceso histórico y titularidad de puntos con pruebas directas.

**Rol:** R3 · **Revisor:** R4 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Bloqueado por:** EVA-01, EVA-02, GRP-02

**GitHub:** [#27](https://github.com/NickSalA/portfolio-course/issues/27) · **Asignado:** @MathiMomos · **Revisión propuesta:** @fabrizio25504

- [ ] Diseñar el permiso de consulta estudiantil según participantes de la actividad y puntos propios.
- [ ] Sustituir la denegación antigua mediante cambios nuevos y comprobados; no restaurar una lectura basada solo en grupo actual.
- [ ] Probar alumno trasladado, nuevo integrante, curso ajeno, docente ajeno y sesión ausente por acceso directo.

**Aceptación:** cada resultado confirmado se puede consultar inmediatamente por sus destinatarios, sin exponer datos ajenos. La evidencia antigua de denegación se conserva como histórica, no como aceptación nueva.

**Documentación:** permisos vigentes, diseño y matriz esperado/observado.

**Seguimiento local de EVA-04.** La migración `0048` habilita la consulta del alumno por matrícula autorizada y destinatarios históricos. Una actividad fechada con grupo verificable puede devolver un pendiente aunque todavía no exista una nota. La política de titularidad de puntos se conservó. La evidencia se registró en [evaluación EVA-04](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#eva-04-27--consulta-estudiantil-de-resultados). El panel corresponde a EVA-05 #28 y la aceptación queda pendiente de revisión independiente. Este seguimiento se actualizó en el repositorio local.

### EVA-05 · Mostrar notas y puntos propios en el panel del alumno

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#interfaces-y-recorrido-visible). El panel existente muestra puntos, no notas. Integrar consulta histórica sin reconstruir el panel completo; verificar actividad/grupo original, pendientes/cero y estados visibles.

**Rol:** R2 · **Revisor:** R4 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Bloqueado por:** EVA-04, BASE-07

**GitHub:** [#28](https://github.com/NickSalA/portfolio-course/issues/28) · **Asignado:** @RobertoPizarro · **Revisión propuesta:** @fabrizio25504

- [ ] Mostrar actividad, nota grupal base y relación con el grupo de la actividad.
- [ ] Mantener consulta de puntos y movimientos propios, separada de calificaciones.
- [ ] Distinguir pendientes y ceros; no agregar un botón de publicación ni una nota final individual no acordada en pantalla.

**Aceptación:** tras el registro, el alumno consulta sus resultados y conserva los de actividades anteriores después de un cambio de grupo.

**Documentación:** recorrido estudiantil y pruebas de carga, vacío y error.

**Seguimiento local de EVA-05:** implementado el panel estudiantil de notas grupales históricas separado de puntos, reutilizando la RPC `list_student_group_grades` de `0048`:

- **Antecedentes BASE-01 atendidos:** [`get-dashboard.ts`](../../portfolio-coursse/lib/student/get-dashboard.ts) consulta `list_student_group_grades` por matrícula activa preservando `0` explícito vs `null` pendiente y aislando fallos (`gradesError`) sin ocultar puntos ni matrícula; [`student-course-card.tsx`](../../portfolio-coursse/components/student-portal/student-course-card.tsx) separa la sección _Notas grupales_ de _Puntos_, muestra fecha en `America/Lima`, grupo histórico de la actividad (indicando cuando difiere del grupo actual) y estado `Pendiente`, sin botón de publicación ni cálculo ajustado individual.
- **Pruebas ejecutadas:** `pnpm test` (`get-student-dashboard.test.ts` ampliado a 5 casos), `pnpm lint`, `pnpm typecheck` y `pnpm build`.
- **Pendiente:** recorrido visual en navegador con sesión sintética y revisión independiente; seguimiento actualizado solo localmente, no en GitHub. Contribución siguiente: `EVA-06 #29`.

### EVA-06 · Comprobar registro y consulta de extremo a extremo

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#comprobaciones-necesarias-para-aceptación-funcional). Ejecutar registro/corrección, límites, consulta por participante histórico y acceso ajeno. Separar pruebas de interfaz, persistencia y políticas directas; el inventario no certifica el recorrido M2.

**Rol:** R4 · **Revisor:** R1 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Bloqueado por:** EVA-03, EVA-05, EVA-07

**GitHub:** [#29](https://github.com/NickSalA/portfolio-course/issues/29) · **Asignado:** @fabrizio25504 · **Revisión propuesta:** @NickSalA

- [ ] Ejecutar registro/corrección docente y consulta del alumno con límites 0/20 y pendiente.
- [ ] Probar alumnos de actividades anteriores, nuevo grupo y acceso ajeno.
- [ ] Contrastar puntos visibles con sus movimientos sin alterar notas.

**Aceptación:** recorrido M2 demostrado con datos sintéticos; defectos reproducibles asignados al autor del módulo y evidencias de su corrección antes del cierre.

**Documentación:** pruebas y resultados de M2.

### EVA-07 · Integrar recuperación de guardados sin duplicación

**Antecedentes BASE-01:** [Contraste de referencia](../03-calidad-y-operacion/inventario-capacidades-base-01.md#5-puntos-y-correcciones). El registro de puntos trata cualquier 23505 como éxito sin verificar equivalencia. Probar UUID con contenido igual/distinto; revisar también confirmación incierta y sobrescrituras concurrentes de notas.

**Rol:** R1 · **Revisor:** R3 · **Milestone:** M2 · **Prioridad:** Alta · **Estado:** Backlog · **Bloqueado por:** EVA-01, EVA-02, GRP-03

**GitHub:** [#30](https://github.com/NickSalA/portfolio-course/issues/30) · **Asignado:** @NickSalA · **Revisión propuesta:** @MathiMomos

- [ ] Comprobar fallos antes/después de confirmar y repetición de acciones de grupos, notas y puntos.
- [ ] Permitir verificar el resultado sin duplicar registros o correcciones.
- [ ] Comunicar rechazo, fallo o confirmación incierta con una acción siguiente comprensible.

**Aceptación:** un reintento equivalente converge al mismo resultado académico; una corrección nueva no se confunde con un reintento y los fallos no se presentan como éxito.

**Contraste y recuperación implementada (seguimiento local, sin cierre en GitHub):**

| Si se pierde la respuesta al… | Cómo comprobar o reintentar                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Elegir grupo                  | Comprobar la selección pendiente: la migración `0056` establece una barrera sobre la revisión de matrícula para impedir que el intento anterior se aplique después de la comprobación.                                                                                                                                                    |
| Guardar una nota              | Reintentar el intento pendiente sin cambiar sus datos. La migración `0055` identifica cada operación y verifica su contenido y autor; una operación distinta no es un replay. El intento persiste tras recargar o desmontar en la misma pestaña mediante `sessionStorage`, pero no tras perder ese almacenamiento ni en otro dispositivo. |
| Registrar puntos              | La migración `0057` coordina la preparación, confirmación y abandono de un intento pendiente por docente y alumno. En otra sesión puede recuperarse el pendiente; conservar también el comprobante para identificar un intento ya confirmado. La ausencia de un pendiente no demuestra que un guardado anterior falló.                    |

**Antecedentes BASE-01:** se reutiliza la RPC `0042` de EVA-02: un UUID coincidente por sí solo no acredita éxito. Para notas se conserva el control de revisión de EVA-01 y para grupos se consulta la matrícula de GRP-03, sin deducir el resultado de un error de red.

**Evidencia:** desde `portfolio-coursse/` pasaron `npm test`, `npm run typecheck`, `npm run lint` y `git diff --check`. Se ampliaron las pruebas SQL de notas, grupos y puntos y se adaptó `current_capabilities.sql`; `test:db` no pudo ejecutarse en el contexto Docker activo, que no contiene `supabase_db_portfolio-course`. En el momento de ese primer intento, el contexto `default` contenía una base con datos e historial hasta `0044`; posteriormente se actualizó tras los ensayos descritos abajo. Las transiciones de puntos dependen del protocolo de servidor, no del almacenamiento local.

**Ensayo aislado de migraciones (seguimiento local):** se restauró el respaldo `/tmp/portfolio-before-eva07.dump` del contenedor en `eva07_restaurada`, con historial hasta `0044` y objetos de `0045` ya presentes. En `eva07_referencia`, copia de esa restauración, se retiraron los objetos de `0045`, se restituyó la función de `0044` y se aplicó `0045`; el diff de `pg_dump --schema-only` de `public` y `academic_access` fue vacío. No es una instalación limpia desde `0001`. En la restauración se registró `0045` y se aplicaron `0046`–`0057`; los registros de ensayo tienen `statements` nulo y no constituyen una receta validada de reparación de Supabase CLI. Pasaron las 18 pruebas SQL regulares individuales tras corregir dos aserciones de QA; GRP-06 pasó solo en su parte no concurrente. Pasaron además 105 pruebas unitarias. El subproceso concurrente de GRP-06 leyó el esquema de `postgres`, creó y eliminó su propia base temporal y falló por la firma antigua de `save_group_grade`; no se ejecutaron escrituras sobre `postgres`. No se ejecutaron carreras EVA-07 ni navegación visual. Las bases `eva07_restaurada`, `eva07_referencia` y `eva07_ensayo_copia` (restauración parcial fallida por permisos) se conservaron. El antecedente BASE-01 de replay equivalente/distinto se comprobó en SQL, no como aceptación integral. Seguimiento actualizado solo localmente, no en GitHub.

**Ensayo posterior de CLI y concurrencia:** Supabase CLI 3.2.0, con `migration repair 0045 --status applied --remote=<URL de eva07_cli_repair> --yes`, reparó una restauración separada del respaldo; registró nombre y 17 sentencias. Un diff de los esquemas `public` y `academic_access` respecto a la copia anterior fue vacío; `postgres` seguía con historial máximo `0044`. La URL apunta explícitamente a la copia y requiere credenciales locales; no se usó el destino predeterminado ni un proyecto enlazado. La reparación de historial no demuestra por sí sola equivalencia de objetos y no se ejecutó `db push` con CLI. El corredor concurrente de GRP-06 se adaptó a la fuente aislada y pasó con `eva07_restaurada` como fuente; detalles y límites en la evidencia de GRP-06. La copia CLI y las bases de QA se conservaron. Seguimiento solo local, no en GitHub.

**Actualización de la instancia local:** después de los ensayos se ejecutó `migration repair 0045 --status applied --yes` y `migration up --local` en el contexto Docker `default`. La CLI aplicó `0046`–`0057` y `migration list --local` confirmó el historial hasta `0057`. Se conserva el respaldo `/tmp/portfolio-before-eva07.dump` dentro del contenedor; no se ejecutó `db reset`. Seguimiento actualizado solo localmente, no en GitHub.

**Carreras EVA-07:** pasaron `supabase/qa/eva_07_concurrency.sh` y `eva_07_concurrency.sql` en una base temporal creada desde el esquema de `eva07_restaurada`, con datos sintéticos y sin escrituras en la fuente. Se observaron bloqueos reales con `pg_blocking_pids`: la barrera y la selección, y el abandono y la confirmación de puntos, se probaron en ambos órdenes; se comprobaron también rechazos de contexto y actores ajenos. La copia de esquema no reproduce todos los privilegios originales, por lo que esto no acredita una auditoría integral de RLS o grants. La revocación durante replay de nota pasó en el ensayo anterior.

**Navegador aislado:** se creó `portfolio-eva07-isolated` con puertos y volúmenes propios y se aplicaron las 57 migraciones desde cero. Con Chrome y datos sintéticos pasaron 5 escenarios EVA-07: respuesta perdida después de confirmar grupo, nota y puntos; confirmación de puntos abortada antes del envío y recuperación desde un segundo contexto; y dos ediciones de nota desde la misma revisión, con una corrección y un conflicto. Los cortes posteriores al commit se verificaron en PostgreSQL antes de abortar la entrega al navegador; se comprobó el estado y la ausencia de duplicados tras recargar. Los contextos son almacenamientos independientes, no dispositivos físicos. Los cortes produjeron errores de ruta en Next: la recuperación posterior pasó, pero la comunicación inmediata del fallo de puntos no queda acreditada. Tras las pruebas quedaron cero usuarios y cursos QA01. También pasaron 106 pruebas unitarias, `typecheck`, `lint` y `git diff --check`. La instancia aislada queda encendida y publica puertos en la red; su configuración temporal está en `.next/eva07-isolated`.

**Comunicación y enlace servidor–Supabase:** la confirmación de puntos captura errores de transporte, conserva el comprobante y presenta un resultado incierto. En la pila aislada pasaron seis escenarios de navegador con inyección `fetch` antes del envío y después de la respuesta de Supabase para notas, grupos y puntos; se comprobó el estado persistido y la ausencia de duplicados. En puntos se observó el aviso inmediato en ambos cortes. La inyección no simula un corte físico ni durante el commit; Next dev registró `The destination stream closed early` durante navegaciones de grupo. Comando y detalle en [`eva07-server-fault-evidence.md`](../../portfolio-coursse/tests/e2e/support/eva07-server-fault-evidence.md). Pasaron también las pruebas unitarias, `typecheck`, `lint` y `git diff --check`.

**Clientes antiguos de notas:** `eva_07_legacy_grade_retries.sql` pasó sobre una base temporal: sin UUID explícito un replay recibe conflicto sin duplicar la escritura, pero no puede confirmar inequívocamente el resultado previo. El ensayo no verificó PostgREST ni los permisos originales.

**Ampliación de pruebas:** pasaron diez escenarios de navegador con inyección `fetch`, incluidos descubrimiento y preparación de puntos antes del envío y después de la respuesta. Se aclararon los mensajes de recuperación y se comprobó que no se duplicaran movimientos. `eva_07_postgrest.py` verificó llamadas autenticadas antiguas de notas: el replay sin UUID devuelve conflicto `40001`/HTTP 500 sin duplicar; con UUID estable converge. La prueba usa PostgREST dedicado y permisos reconstruidos, no autentica con Supabase Auth ni audita RLS. El aviso `The destination stream closed early` procede del cierre del stream en React; no se observó fallo funcional asociado en los escenarios, pero no se identificó su desencadenante concreto.

**Recuperación de confirmaciones de puntos:** `0059` y la interfaz incorporan descubrimiento y reconocimiento explícito de confirmaciones nuevas entre sesiones; una nueva operación queda bloqueada hasta reconocer la anterior. Las confirmaciones anteriores a `0059` requieren conciliación por historial o comprobante. La migración y su prueba SQL pasaron en un contenedor efímero con datos sintéticos; la copia de esquema emitió errores de restauración de privilegios por defecto, por lo que no acredita los permisos completos. Se probó con dos sesiones la revocación de rol, pero esa carrera todavía no está automatizada. No se ha aplicado `0059` a la instancia local ni probado en navegador. Si se revoca el acceso, resolver intentos retenidos requiere restablecerlo o diseñar una vía administrativa autorizada.

**Permisos efectivos:** `eva_07_effective_permissions.sql` pasó en la pila aislada con migraciones reales hasta `0057`, sin grants adicionales; probó acceso directo de `anon` y `authenticated`, docente ajeno y RPC antiguas. No verifica PostgREST ni la nueva migración `0059`.

**Avance posterior de recuperación:** `0059` pasó las pruebas de permisos reales y 13 escenarios de navegador en la pila aislada, incluidos dos contextos para confirmaciones y anulaciones. `0060` incorpora intentos de notas en servidor, reconocimiento, abandono y recuperación entre sesiones, y retira la RPC antigua de escritura; se exige despliegue coordinado. Pasaron tres escenarios de navegador de notas entre contextos, la suite SQL regular y carreras de confirmación y abandono en ambos órdenes, además de 134 pruebas unitarias, `typecheck`, `lint` y `git diff --check`. Las pruebas concurrentes usan bases con grants reconstruidos; las comprobaciones de permisos efectivos usan la pila aislada. Los cambios posteriores de reconciliación por celda pasaron pruebas unitarias, pero no se volvieron a comprobar visualmente. `0060` se aplicó solo a la pila aislada y se registró manualmente con `statements` nulo, no mediante reparación completa de CLI; `0059` y `0060` no se aplicaron a la instancia local con datos.

**Preparación para comprobación manual:** se creó `/tmp/portfolio-before-0059-0060.dump` dentro del contenedor local y se aplicaron `0059` y `0060` con `supabase migration up --local` en el contexto Docker `default`, sin resetear. El historial alcanzó `0060`; después se observaron 2 usuarios y 1 curso. Pasaron `pnpm build` y las 134 pruebas unitarias. La comprobación manual aún está pendiente; seguimiento solo local, no GitHub.

**Simplificación del registro de puntos:** tras la comprobación manual se eliminó la exposición del comprobante JSON y los pasos normales de preparación y reconocimiento: el docente registra con un solo botón y la coordinación queda interna. Ante un intento pendiente se ofrece recuperarlo o descartarlo. En la pila aislada pasaron 11/11 pruebas E2E de puntos y, en el bloque EVA-07 completo, 17/18; falló una aserción de notas cuya interceptación observó el estado anterior al guardado. Pasaron 134 unitarias, `typecheck` y `lint`. Pendiente de comprobación visual por el usuario; seguimiento solo local, no GitHub.

**Simplificación solicitada para notas:** se eliminó el reconocimiento manual y, mediante `0062`–`0063`, una nota nueva captura al confirmar los integrantes actuales activos y autorizados del grupo, no la composición histórica en la fecha de la actividad. Las correcciones conservan destinatarios; una matrícula ya atribuida a otro grupo en la misma evaluación no recibe otra nota. Esto cambia el criterio académico: si alguien cambia de grupo entre la actividad y el guardado, recibirá la nota según su grupo al guardar. Las notas anteriores conservan sus destinatarios. Pasaron la suite SQL completa en la pila aislada y las pruebas unitarias; el recorrido E2E actualizado no se ejecutó por un servidor Next ya activo. Las migraciones se aplicaron a la instancia local con respaldo previo, no se actualizó GitHub. La consulta estudiantil de pendientes y los reclamos aún contienen lógica histórica: su alineación corresponde a EVA-04 #27 y REC-02, respectivamente.

**Pendiente para aceptar EVA-07 #30:** validar instalación limpia y despliegue coordinado de `0059`–`0060`, así como pestañas antiguas y recuperación entre dispositivos físicos. Un reconocimiento de puntos cuya respuesta se pierde solo puede repetirse inequívocamente si se conserva el comprobante; de otro modo hay que conciliar el historial. Los intentos retenidos tras revocación de acceso requieren una vía administrativa o restablecer acceso. Comprobar visualmente la reconciliación por celda y automatizar la carrera de revocación de puntos. Desplegar `0056` y `0057` junto con la interfaz y contemplar pestañas antiguas: las RPC anteriores de grupos y puntos ya no permiten nuevas escrituras. Sigue pendiente la carrera por el último cupo de GRP-03 #20. No se declara usabilidad ni aceptación de extremo a extremo (EVA-06 #29).
