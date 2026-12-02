# Consolidación documental de M1 — DOC-01 #47

Esta síntesis reúne evidencia existente para el informe sobre la preparación de acceso, padrón y grupos. No constituye una nueva demostración ni una aceptación del hito. El [caso vigente](../01-definicion/caso-evaluacion-grupal.md), el [estado actual](estado-actual.md) y el [registro detallado de evaluación](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md) prevalecen sobre una lectura aislada de este resumen. El [inventario BASE-01](inventario-capacidades-base-01.md) es un corte histórico de inspección estática hasta la migración `0029`, no una certificación del sistema actual.

## Síntesis para el informe

El proyecto aborda el registro y seguimiento de evaluaciones grupales. En M1 se consideró la preparación del contexto académico: acceso mediante identidad autorizada, organización de periodos y cursos, incorporación de alumnos al padrón y configuración y selección de grupos. Se reutilizaron capacidades existentes y se contrastaron con las reglas del caso; la existencia de una pantalla o de código no se consideró por sí sola prueba de funcionamiento.

La evidencia disponible combina inspección de código, pruebas automatizadas en entornos locales y algunos recorridos de interfaz. Entre los resultados registrados se encuentran la sincronización de identidad y matrícula bajo diversos órdenes y condiciones, recorridos locales de acceso con identidades sintéticas y Google OAuth, y comprobaciones SQL de ventanas y trayectoria de grupos. También se documentó la configuración del correo y un envío de prueba. Estos resultados corresponden a los entornos y escenarios indicados en sus registros, no a una certificación de producción ni a una demostración integral de M1. Las reglas de cálculo para la exportación se acordaron como supuesto del equipo, sujeto a revisión, y no como confirmación del profesor.

## Antecedentes y evidencia consolidada

Los resultados siguientes fueron **registrados anteriormente** en las fuentes enlazadas; esta consolidación no repite esas ejecuciones.

| Antecedente | Contraste y evidencia registrada | Límites y seguimiento |
| --- | --- | --- |
| [BASE-01 #10](../backlog/01-base-y-acceso.md) | El inventario identificó acceso, cursos, padrón y grupos existentes, así como riesgos y comprobaciones pendientes. | La inspección no probó recorridos ni despliegue; el inventario se conserva como referencia histórica. |
| [BASE-06 #15](../backlog/01-base-y-acceso.md) | [Pruebas SQL aisladas](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#base-06-15--vinculación-de-autorización-y-matrícula) registran sincronización de matrícula, repetición, baja, conflictos y concurrencia de una misma identidad; también se registran lint, tipos, pruebas y compilación. | Queda comprobar inicio real con Google en ambos órdenes de incorporación. La carrera por el último cupo corresponde a GRP-03 #20. |
| [BASE-07 #16](../backlog/01-base-y-acceso.md) | Se registraron [recorridos locales](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#base-07-16--experiencia-de-acceso-y-contexto-académico) en escritorio y móvil, y OAuth real local para cuenta no autorizada y docente. | No acreditan todos los escenarios ni OAuth desplegado; faltan el fallo de runtime y la decisión sobre retorno tras sesión vencida. QA-01 #42 recoge la revisión de accesibilidad, sin declarar conformidad total. |
| [BASE-08 #17](../backlog/01-base-y-acceso.md) | La [guía de correo](aviso-por-correo.md) y la ficha registran pruebas simuladas y un envío SMTP de prueba, sin publicar secretos. | La aceptación del servidor SMTP no demuestra entrega ni lectura; la revisión de R1 permanece pendiente. La integración posterior se sigue en REC-06 #36. |
| [GRP-05 #22](../backlog/02-grupos-y-participantes.md) | Se registró `PASS GRP-05` en Supabase local para ventanas, aislamiento y trayectoria histórica, entre otros casos; véase la [ejecución documentada](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#ejecución-en-docker--supabase-local-grp-05-22-rec-07-37-exp-04-41). | Sigue pendiente la carrera real de dos sesiones por el último cupo (GRP-03 #20) y revisión en PR. |
| [EXP-01 #38](../backlog/05-exportacion.md) | El [caso](../01-definicion/caso-evaluacion-grupal.md) y la [evidencia de decisiones](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#exp-01-38-decisiones-y-evidencia-documental) fijan columnas, tratamiento de puntos y redondeo como supuesto del equipo. Hay pruebas posteriores documentadas del cálculo y XLSX. | Los ejemplos de decisión no son una prueba de la exportación. La revisión independiente de R3 queda pendiente; la aceptación funcional se sigue en EXP-02 #39, EXP-03 #40 y EXP-04 #41. |

Los antecedentes del inventario sobre ausencia de historia y cálculo describen el corte inicial, no necesariamente el código posterior: existen implementaciones y pruebas posteriores documentadas en GRP-05 y EXP-02–04. No se modifica el inventario histórico ni se da por aceptado el comportamiento completo a partir de estas evidencias parciales.

## Demostración, aportes y preparación posterior

- **Demostración:** existen los recorridos concretos de BASE-07 y las pruebas locales enlazadas arriba. No se encontró constancia de una demostración integral de M1 ante el equipo; registrar fecha, versión, participantes, recorrido y resultados si se dispone de ella. No se ha ejecutado un recorrido visual nuevo para DOC-01.
- **Aportes:** las fichas y registros enlazados identifican responsables y evidencias, pero no acreditan por sí solos que se hayan reunido y revisado aportes de los cinco integrantes para esta consolidación. R1 debe completar esa recopilación y solicitar la revisión de R5.
- **Bloqueos y acciones para M2:** conservar los límites de acceso, matrícula e historia al documentar registro y consulta; completar las verificaciones de BASE-06, BASE-07 y GRP-03 indicadas arriba. Los recorridos y evidencias específicos de M2 se siguen en [DOC-02 #48](../backlog/07-documentacion-y-entrega.md#doc-02--consolidar-documentación-y-revisión-de-m2); no se ejecutan ni cierran aquí.
- **Referencias históricas:** los cuatro artefactos de planificación originales se localizaron en el historial Git, commit `fdb666f97afbc8722fd5da8687f9ab5fe90996e0`, y se enlazan desde el [registro de evaluación](../automatizaciones/gestion-evaluacion-grupal/evaluacion.md#referencias). Son material histórico y no sustituyen el caso vigente.

## Estado de la consolidación

Se consolidó documentación local y se identificaron fuentes y pendientes sin incluir datos académicos reales ni credenciales. Quedan pendientes la recopilación confirmada de aportes de los cinco, la constancia o identificación de ausencia de demostración integral, y la revisión de R5. Hasta contar con esa evidencia no corresponde declarar aceptada DOC-01. El seguimiento actualizado está en la ficha local; no se modificó ni verificó el estado de GitHub.
