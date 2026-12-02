# EVA-07 #30 — fallo entre servidor y Supabase

Seguimiento y evidencia local en este archivo de soporte E2E; no se actualizó GitHub ni la ficha del backlog. El inventario BASE-01 es histórico: su hallazgo de idempotencia semántica de puntos no se verifica con este ensayo. El contraste anterior de replay igual/distinto está documentado en la ficha EVA-07 y se comprobó en SQL; no equivale a aceptación integral.

## Ejecución

Desde `portfolio-coursse`, con Docker y la pila `portfolio-eva07-isolated` activa (API `127.0.0.1:55421`, base `supabase_db_portfolio-eva07-isolated`), dependencias instaladas y Chrome disponible:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome node tests/e2e/support/run-eva07-server-fault.cjs
```

El lanzador obtiene claves del Kong aislado sin imprimirlas, usa un directorio temporal exclusivo, arranca Next en el puerto 3107 y ejecuta diez pruebas, en serie. El preload intercepta una sola vez la RPC seleccionada (`save_group_grade`, `select_course_group_versioned` o `coordinate_point_attempt` con `operation: confirm`) en la API aislada: antes de enviar la solicitud o después de recibir y consumir una respuesta HTTP completa. Para puntos también se interceptan por separado las llamadas de descubrimiento y preparación. Después de enviar se exige HTTP 200 para notas y puntos, y 204 para grupos; se consulta PostgreSQL para comprobar la confirmación. No interrumpe la red físicamente ni simula un corte durante el commit. No usar el preload fuera de esta prueba.

## Resultado observado

Última ejecución local: **10/10 pasaron** en Chrome, incluidos fallos de descubrimiento y preparación de puntos antes del envío y después de la respuesta. En la primera ejecución ampliada pasaron 5/6; el test de grupo post-commit esperaba erróneamente HTTP 200 y se corrigió para exigir el HTTP 204 observado, antes de repetir toda la suite. En Next dev se registró `The destination stream closed early` durante la navegación de grupo; las aserciones de estado, recuperación e interfaz completaron correctamente, pero el origen de esos mensajes no pudo atribuirse a un cierre concreto; procede del cierre del stream en React.\n\nEn notas se editó la misma nota sintética de 14 a 15, se observó el aviso de confirmación incierta, se recargó y se reintentó el intento pendiente:

- Antes del envío: la consulta SQL observó `14.00:1:0:1` (nota, revisión, correcciones, operaciones); después del reintento, `15.00:2:1:2`.
- Después de la respuesta de Supabase: se observó HTTP 200 y `15.00:2:1:2` antes del reintento; después permaneció `15.00:2:1:2`, sin corrección ni operación duplicada.

En puntos, el fallo se armó después de preparar un intento de 5 puntos por colaboración y antes de confirmar. En ambos cortes el diálogo mostró inmediatamente «No se pudo confirmar el resultado. Conserva el comprobante y consulta el historial antes de reintentar el mismo intento» y conservó el comprobante idéntico. La consulta SQL contó intentos totales, pendientes y movimientos asociados:\n\n- Antes del envío: `1:1:0`; tras recargar, recuperar el comprobante y confirmar, `1:0:1`.\n- Después de respuesta HTTP 200: `1:0:1`; al recargar se informó que el movimiento ya constaba en el historial y permaneció `1:0:1`.\n\nEn grupos, la consulta contó grupo actual e historial de matrícula. Antes del envío permaneció en grupo 1 con 3 registros; la barrera al recargar mantuvo ese estado y una selección posterior cambió al grupo 2 con 4 registros. Después de la respuesta HTTP 204, ya estaba en grupo 2 con 4 registros; al recargar y aplicar la barrera se mantuvo ese estado, sin historia duplicada. En ambos casos se vio la alerta de confirmación incierta y se comprobó que el marcador local se eliminó.\n\nTras la última ejecución, una consulta a la base aislada encontró cero usuarios `@example.test` y cero cursos `QA01%`. También pasaron ESLint sobre los archivos E2E y harness, `pnpm exec tsc --noEmit` y `git diff --check`. No se utilizó la instancia original. Se probaron navegación y recuperación en Chrome en este entorno; no se acredita usabilidad general, dispositivos físicos, aislamiento RLS ni disponibilidad bajo todos los fallos.

## Pendientes y responsables

EVA-07 #30 sigue abierto: estos escenarios verifican el aviso inmediato de la confirmación de puntos bajo errores de fetch servidor–Supabase, no todas las formas de fallo ni la pérdida de respuesta navegador–servidor. Permanece pendiente la recuperación entre dispositivos físicos. La compatibilidad de notas antiguas se ensayó por PostgREST dedicado: el replay sin UUID devuelve conflicto HTTP 500 sin duplicar; el ensayo no audita permisos originales. La carrera por último cupo corresponde a GRP-03 #20 y la aceptación integrada a EVA-06 #29. No se modificaron archivos de implementación de puntos.
