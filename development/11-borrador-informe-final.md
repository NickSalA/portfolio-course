# Plataforma de gestión académica para el registro y seguimiento de evaluaciones grupales

## Carátula

- Curso: Automatización y Control de Software 2026-2
- Entrega: informe final de semana 16
- Contexto del caso: docente de la Universidad Nacional Mayor de San Marcos
- Institución de presentación: por completar
- Docente del curso: por completar
- Integrantes: por completar
- Fecha: por completar

## Presentación

Este borrador integrado reúne el análisis del caso, los objetivos, el diseño, el prototipo documental, la arquitectura y los resultados previamente documentados de la plataforma. Distingue la solución prevista, la implementación registrada, las comprobaciones locales y los pendientes de aceptación. El informe incluye una observación puntual de tiempos en un recorrido con un docente, según lo reportado por el equipo. Los datos institucionales, integrantes y fecha de la carátula quedan pendientes de confirmación.

## Índice

1. Introducción y planteamiento del problema
2. Objetivos
3. Marco teórico y arquitectura
4. Caso de aplicación y propuesta de solución
5. Implementación y resultados
6. Observación de tiempos y limitaciones
7. Conclusiones y recomendaciones
8. Referencias (APA 7)
9. Anexos: procesos, prototipo e instrumentos

---

# 1. Introducción y planteamiento del problema

## 1.1 Introducción

La gestión de evaluaciones grupales requiere relacionar los trabajos evaluados con sus participantes, registrar calificaciones y permitir su revisión. Este proyecto plantea desarrollar una plataforma de gestión académica que reúna el registro y el seguimiento de las evaluaciones en los cursos del docente del caso de estudio, situado en la Universidad Nacional Mayor de San Marcos.

La plataforma contempla acceso docente y estudiantil, periodos, cursos, incorporación del padrón, matrícula, organización de grupos y puntos individuales. Dentro de ese contexto se seleccionan dos etapas relacionadas: el registro de evaluaciones grupales y el seguimiento mediante consulta de resultados y atención de reclamos. El docente conserva la responsabilidad de evaluar los trabajos y decidir sus calificaciones.

El informe integra el diseño con evidencias de implementación y pruebas locales ya registradas, sin equipararlas a una aceptación integral ni a una evaluación en producción. El capítulo 5 delimita la evidencia documentada y el capítulo 6 presenta la comparación puntual de tiempos reportada por el equipo y sus limitaciones.

## 1.2 Realidad problemática

De acuerdo con el relato del responsable del proyecto sobre la situación comunicada por el profesor, este trabajaba con varios archivos XLSX. El SUM le proporcionaba la relación de alumnos, pero debía elaborar su propia plantilla para registrar notas. Los estudiantes formaban sus grupos por su cuenta.

Para registrar la calificación de un trabajo, el docente debía consultar o revisar el entregable, identificar si correspondía a un grupo y reconocer a sus integrantes. Después buscaba a cada alumno en su archivo de notas y anotaba individualmente la calificación. La evaluación de un solo trabajo grupal daba lugar, por tanto, a búsquedas y anotaciones repetidas.

Los alumnos tampoco disponían de un medio individual de consulta de sus puntos durante el ciclo, salvo sus propias anotaciones. El registro permanecía en poder del docente y su efecto se conocía al cierre del curso. Compartir el registro general planteaba una preocupación por la exposición de información de otros alumnos. La necesidad expresada incluía facilitar la revisión durante el ciclo y la comunicación oportuna de desacuerdos, en lugar de descubrir diferencias al finalizar.

El esfuerzo de búsqueda y anotación está descrito en el relato. Su incidencia sobre el tiempo es una interpretación del responsable del proyecto que deberá evaluarse; no se dispone de tiempos medidos ni de una frecuencia documentada de errores. Las aclaraciones del caso proceden de ese relato y de los acuerdos del equipo, no de entrevistas o mediciones realizadas para este informe.

## 1.3 Problema central

El registro de las evaluaciones grupales requiere identificar a los participantes de cada trabajo, buscarlos individualmente y repetir la anotación de una misma calificación en archivos separados. A esta gestión manual se suma la falta de un medio individual de consulta de puntos durante el ciclo que facilite la revisión de la información y el seguimiento de desacuerdos.

El problema no es el uso de hojas de cálculo en sí mismo, sino la separación entre la organización de los estudiantes, el registro de resultados y su revisión.

## 1.4 Formulación del problema

¿En qué medida el uso de una plataforma de gestión académica contribuye a mejorar el registro y seguimiento de las evaluaciones grupales en los cursos del docente del caso de estudio?

En esta pregunta, **registro** comprende la asociación de calificaciones con grupos y participantes, su revisión y corrección. **Seguimiento** comprende la consulta individual de resultados y la atención de reclamos. No se refiere al seguimiento del aprendizaje en todas sus dimensiones.

## 1.5 Justificación

El proyecto busca sustituir la búsqueda y anotación repetitiva por un registro de calificación por grupo, relacionado con los participantes de cada actividad. También propone un medio de consulta en el que cada estudiante acceda únicamente a sus puntos y notas grupales correspondientes, sin compartir el archivo general del docente.

La atención de reclamos permite complementar la consulta con un recorrido identificable de presentación, revisión y respuesta. La visibilidad de notas grupales y los reclamos dentro de la plataforma son decisiones adoptadas al delimitar la solución, no hechos que se atribuyan retrospectivamente a una petición inicial literal del profesor.

Se espera facilitar el trabajo de registro y la revisión oportuna de resultados. La magnitud de esa contribución se analizará mediante pruebas y criterios de evaluación. Su pertinencia para el curso radica en combinar actividades repetitivas, validaciones, eventos, estados, detección de situaciones excepcionales y seguimiento de solicitudes dentro de un proceso académico delimitado.

## 1.6 Delimitación general

El proyecto comprende el registro de notas grupales, consulta de resultados propios, reclamos, revisión docente y exportación XLSX por curso. La carga del padrón, el acceso autorizado y la selección de grupos son funciones de apoyo. La consulta y los reclamos de puntos individuales complementan el recorrido estudiantil; su aplicación en el cálculo de exportación se describe en la sección 4.12.

La plataforma no recibe trabajos ni administra sus plazos de entrega, no evalúa automáticamente su contenido y no se integra con el SUM para publicar calificaciones oficiales.

---

# 2. Objetivos

## 2.1 Objetivo general

Desarrollar una plataforma de gestión académica para el registro y seguimiento de las evaluaciones grupales en los cursos del docente del caso de estudio.

## 2.2 Objetivos específicos

1. Analizar el proceso actual de registro y seguimiento de las evaluaciones grupales para identificar las necesidades de los docentes y estudiantes.
2. Diseñar el funcionamiento de la plataforma a partir de los requisitos y las reglas del proceso de evaluación.
3. Implementar las funciones de registro y seguimiento de las evaluaciones grupales y las funciones de apoyo necesarias para su operación.
4. Evaluar la contribución de la plataforma al registro y seguimiento de las evaluaciones grupales mediante pruebas de funcionamiento e indicadores acordados.

## 2.3 Correspondencia con los productos del proyecto

| Objetivo         | Producto asociado                       | Apartados que lo desarrollan o planifican |
| ---------------- | --------------------------------------- | ----------------------------------------- |
| OE1. Analizar    | Diagnóstico y requisitos                | Capítulos 1 y 4; anexo A                  |
| OE2. Diseñar     | Diseño y prototipo                      | Capítulos 3 y 4; anexos B y C             |
| OE3. Implementar | Plataforma y comprobaciones registradas | Capítulo 5                                |
| OE4. Evaluar     | Evidencia, observación e instrumentos   | Capítulos 5 y 6; anexos E y F             |

Los objetivos corresponden al proyecto completo. Sus productos se desarrollan de manera progresiva conforme al plan de trabajo. La carga del padrón, la selección de grupos, la consulta de puntos, los reclamos y el aviso al docente se detallan en el alcance, sin convertirse en objetivos independientes.

---

# 3. Marco teórico y arquitectura

El proyecto tiene como objetivo desarrollar una plataforma de gestión académica para el registro y seguimiento de las evaluaciones grupales en los cursos del docente del caso de estudio. Este capítulo explica los conceptos que orientan su funcionamiento: automatización de tareas repetitivas, organización de la información académica, control de registros, seguimiento estudiantil, privacidad, accesibilidad y evaluación de la solución.

Se distinguen los fundamentos bibliográficos de las reglas particulares del proyecto. La descripción del proceso actual procede del relato del solicitante; las decisiones funcionales corresponden a los acuerdos registrados en el plan de refinamiento. Estas fuentes del caso no se presentan como entrevistas ni como resultados de observación directa.

## 3.1 Automatización de tareas repetitivas y gestión por procesos

La automatización consiste en ejecutar actividades recurrentes conforme a reglas definidas, sin exigir que una persona repita cada operación. La gestión por procesos permite examinar esas actividades como un conjunto relacionado de entradas, responsables, decisiones y resultados. La presentación editorial de Dumas et al. (2018) sitúa la identificación, el análisis, el rediseño, la automatización y el seguimiento dentro de un mismo ciclo de gestión.

Según el relato del solicitante, el registro anterior exige identificar a los integrantes de cada grupo y trasladar la misma nota, alumno por alumno, a Excel. La tarea repetitiva no es emitir el juicio académico, sino localizar a sus destinatarios y reproducir el resultado. La plataforma busca que el docente registre una calificación grupal y que esta se relacione con quienes participaron en la actividad, conservando su presentación individual al preparar el archivo del curso.

La ventaja esperada es reducir la repetición y las oportunidades de omisión o transcripción incorrecta. Su límite es que una regla equivocada o una composición de grupo mal registrada también puede reproducir errores. Por ello, se recomienda automatizar actividades con reglas claras y conservar la revisión docente sobre los resultados y sus correcciones. Automatizar el registro no equivale a calificar automáticamente los trabajos.

## 3.2 Gestión académica y organización de la información

En este proyecto, la gestión académica comprende la organización de cursos, grupos, evaluaciones, notas y puntos, junto con las responsabilidades de docentes y estudiantes. Digitalizar estos registros significa disponer de información ordenada para trabajar y consultar; mejorar la gestión requiere, además, definir quién registra, quién consulta y cómo se atienden las discrepancias.

UNESCO (s. f.), en la presentación del Informe GEM 2023, reconoce la gestión del sistema educativo entre los ámbitos en que puede contribuir la tecnología, pero también señala la importancia del acceso, la regulación y la preparación docente. Este enfoque permite situar la plataforma como apoyo a una necesidad académica concreta, no como una mejora educativa garantizada por el solo uso de medios digitales.

La organización común de la información puede facilitar su consulta y disminuir la necesidad de reunir registros separados. Como contrapartida, exige mantenerlos actualizados y que los usuarios comprendan el procedimiento. Se recomienda delimitar la plataforma al registro y seguimiento de evaluaciones, sin confundirla con un sistema que recibe trabajos, controla entregas o administra todos los procesos de la institución.

## 3.3 Evaluación grupal y participantes autorizados

La nota grupal corresponde a una actividad colectiva. El registro relaciona la actividad con sus participantes autorizados, sin inferir cuánto aportó cada integrante ni demostrar por sí solo la equidad de la calificación.

## 3.4 Registro y control académico

El registro conserva un resultado y su contexto: curso, evaluación, grupo o alumno correspondiente. El control académico comprende la revisión de que esa información sea completa, coherente y susceptible de corrección por el responsable. La trazabilidad, en este contexto, es la posibilidad de explicar a qué actividad corresponde una nota y reconocer las modificaciones pertinentes.

Un control esencial es distinguir una nota pendiente de una calificación de cero. La primera indica que todavía no se ha registrado un resultado; la segunda expresa una decisión académica del docente. Confundirlas alteraría la interpretación del avance y de los promedios. Del mismo modo, una corrección debe quedar vinculada al registro que modifica, en lugar de generar resultados contradictorios.

Los puntos individuales se conservan como un registro distinto de la nota grupal. Según informa el usuario, el docente confirmó la regla vigente: los puntos se aplican automáticamente al preparar la exportación del curso. En el cálculo ordinario, cada punto aumenta una unidad de nota individual en los trabajos con margen, sin superar 20 por trabajo ni modificar las notas grupales base. Los trabajos tienen igual peso y los puntos no se repiten entre ellos; el excedente queda identificado sin aplicación.

La exportación solo calcula: no consume ni modifica los puntos. El promedio de cierre requiere las notas de los trabajos incluidos y se muestra con dos decimales, redondeando únicamente el resultado final. Estas reglas ilustran la importancia de separar los registros originales de los resultados calculados. El detalle definitivo de las columnas del archivo permanece por precisar.

El beneficio esperado del control es facilitar la revisión y evitar interpretaciones ambiguas. Su costo es la necesidad de acordar y mantener reglas comprensibles; ninguna validación sustituye la responsabilidad docente sobre la calificación.

## 3.5 Seguimiento, consulta y atención de reclamos

El seguimiento académico es la posibilidad de consultar los resultados y conocer la atención de las discrepancias a lo largo del curso. Se diferencia del registro porque considera lo que ocurre después de guardar una nota: acceso del estudiante, identificación de posibles errores y respuesta del docente.

En la plataforma, las notas grupales y los puntos quedan disponibles para sus destinatarios cuando el docente confirma su registro, sin una publicación posterior. Cada alumno consulta sus puntos y las notas de las actividades en las que participó. Esta disponibilidad puede favorecer una revisión oportuna, aunque no garantiza que el alumno consulte o comprenda el resultado.

El reclamo es una solicitud de revisión vinculada a un registro específico. Su recorrido es **Pendiente → En revisión → Respondido**. El docente emite la decisión final y explica por qué mantiene o corrige el resultado. Responder no cambia automáticamente una nota o un movimiento de puntos: la corrección, cuando corresponda, es una acción expresa del docente.

Cualquier participante de una actividad puede presentar el único reclamo del grupo sobre esa evaluación. Los participantes autorizados y el docente pueden consultar su estado y respuesta. Para puntos individuales, solo el alumno titular puede reclamar sobre un movimiento propio y consultar la respuesta con el docente. No se admiten solicitudes duplicadas sobre el mismo registro ni reapertura después de la respuesta.

Al presentar un reclamo se avisa por correo al docente responsable mediante un mensaje breve y un enlace, sin incluir calificaciones, puntos o el texto del reclamo. El aviso facilita advertir una solicitud nueva, pero no reemplaza su atención dentro de la plataforma ni acredita que el mensaje haya sido leído. Este procedimiento aporta orden y un estado consultable, a cambio de requerir atención docente; no constituye una conversación ni una instancia adicional de apelación.

## 3.6 Privacidad y confidencialidad académica

La privacidad implica limitar el uso y la divulgación de información personal; la confidencialidad exige que los registros sean conocidos únicamente por sus destinatarios autorizados. En una plataforma académica, disponer de información centralizada no justifica hacerla visible a todo el curso.

Las reglas del caso aplican esta distinción: los puntos y sus reclamos son individuales; las notas y los reclamos grupales se consultan según la participación en la actividad. Los avisos por correo remiten a la plataforma sin exponer el contenido académico, y los ejemplos de demostración deben utilizar datos ficticios.

Estas medidas buscan evitar la exposición innecesaria y permitir consultas propias sin divulgar resultados ajenos. Exigen, como contrapartida, revisar cuidadosamente los destinatarios de cada información. Son criterios funcionales de protección; la normativa aplicable requiere una revisión específica antes de afirmar cumplimiento legal.

## 3.7 Accesibilidad y facilidad de uso

La accesibilidad busca que personas con diferentes capacidades puedan percibir, comprender y utilizar la información. WCAG 2.2 organiza este propósito en cuatro principios: perceptible, operable, comprensible y robusto (World Wide Web Consortium, 2024). La facilidad de uso se refiere aquí a que docentes y estudiantes puedan completar sus tareas y entender sus resultados sin confusión innecesaria.

Para el proyecto, estos conceptos orientan etiquetas claras, navegación consistente, texto legible, uso del teclado, indicación visible de la posición de navegación y mensajes que expliquen cómo corregir errores. Los estados de los reclamos deben reconocerse mediante palabras, no solo colores. También debe ser evidente la diferencia entre una nota pendiente y un cero registrado.

Estas medidas pueden reducir barreras en el registro y la consulta. Su límite es que requieren evaluación con los recorridos completos y no cubren todas las necesidades de todas las personas. Se recomienda considerarlas desde el diseño; una representación de pantallas no basta para declarar conformidad con WCAG.

## 3.8 Prototipo y evaluación de la solución

Un prototipo representa la organización de la información y los recorridos de uso para revisar si el diseño comunica lo necesario. Permite discutir cómo registrar una nota grupal, consultar resultados propios y atender un reclamo antes de cerrar las decisiones de funcionamiento. Su utilidad es detectar omisiones y ambigüedades; su límite es que mostrar una pantalla no demuestra la corrección de los registros ni la mejora del proceso.

Las pruebas de funcionamiento contrastan acciones y reglas con resultados esperados. La evaluación del proyecto examina su contribución al registro y seguimiento mediante indicadores acordados. Conviene distinguir ambas: cumplir una regla no demuestra, por sí solo, que el procedimiento sea más rápido o comprensible.

Como dimensiones candidatas se consideran el tiempo necesario para registrar notas, la correspondencia entre participantes y resultados, la posibilidad de completar una consulta propia y la comprensión del estado y respuesta de un reclamo. El método, los participantes y los valores de comparación deben acordarse antes de medir. Una comparación con el procedimiento anterior requerirá tareas equivalentes y condiciones descritas; no se atribuyen mejoras sin evidencia.

En conjunto, estos conceptos orientan una plataforma que disminuya operaciones repetitivas, conserve registros interpretables y facilite el seguimiento por sus destinatarios, manteniendo el juicio académico y la resolución de reclamos bajo responsabilidad docente.

## 3.9 Arquitectura técnica

La [arquitectura técnica observada](../docs/02-diseno/arquitectura-tecnica.md) describe una aplicación web única con Next.js, React y TypeScript, y Supabase como soporte de autenticación y PostgreSQL. No se identificó un servidor independiente de automatización. Esta descripción corresponde a la documentación del repositorio y no verifica la configuración de un entorno productivo.

| Componente                | Responsabilidad documentada                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplicación y presentación | Rutas y componentes para acceso, gestión docente y consulta estudiantil; entre las vistas documentadas están `/teacher/grades`, `/teacher/points` y `/student`.        |
| Servicios de aplicación   | Consultas, autorización académica y acceso a Supabase; el servidor interviene en operaciones y exportación por curso.                                                  |
| Datos y controles         | PostgreSQL, migraciones, políticas RLS y funciones RPC para persistencia y restricciones de acceso. Su existencia en el repositorio no certifica su despliegue remoto. |
| Salidas y comunicación    | Exportación XLSX por curso y aviso técnico de reclamos por SMTP. El aviso no demuestra por sí mismo entrega o lectura.                                                 |

En el recorrido previsto, el docente registra resultados y el alumno consulta los que le corresponden; los reclamos se tramitan en la aplicación y la exportación apoya el trabajo docente, sin integración de publicación con el SUM. La [consolidación de M2](../docs/03-calidad-y-operacion/consolidacion-m2-doc-02.md) describe RPC y controles de lectura estudiantil, así como mecanismos de recuperación de guardados. La evidencia de esos controles es local y acotada, no una certificación general de seguridad o de operación.

---

# 4. Caso de aplicación y propuesta de solución

## 4.1 Visión general de la plataforma

La plataforma organiza los cursos del docente por periodo académico. A partir del padrón institucional se habilita el acceso de los alumnos y su vinculación al curso. Estos pueden elegir grupo durante la ventana establecida y consultar sus resultados. El docente registra notas grupales y puntos individuales, revisa reclamos y descarga la información del curso en XLSX.

| Componente                          | Relación con el proyecto                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Periodos y cursos                   | Contexto de organización y responsabilidad docente                                                     |
| Padrón, acceso y matrícula          | Incorporación y vinculación de alumnos autorizados; no equivale a matricularlos oficialmente en el SUM |
| Configuración y selección de grupos | Apoyo para identificar participantes de las evaluaciones                                               |
| Registro de notas grupales          | Primera etapa principal: una calificación por grupo y actividad                                        |
| Consulta de resultados y reclamos   | Segunda etapa principal: seguimiento de evaluaciones                                                   |
| Puntos individuales                 | Registro y consulta relacionados; reclamos privados y cálculo individual al exportar                   |
| Exportación XLSX                    | Salida por curso para uso del docente, sin integración con el SUM                                      |

## 4.2 Actores y responsabilidades

**Docente responsable:** prepara sus cursos, incorpora alumnos, define número y capacidad de grupos y habilita su selección. Evalúa los trabajos fuera de la plataforma, registra y corrige notas y puntos, atiende reclamos y exporta la información. Decide sobre la procedencia de cada reclamo.

**Alumno autorizado:** accede a sus cursos, elige o cambia de grupo cuando está permitido, consulta sus resultados y presenta reclamos sobre los registros que le corresponden. No modifica calificaciones ni consulta información académica ajena.

La plataforma relaciona registros, verifica condiciones, muestra resultados y estados y avisa al docente de nuevos reclamos. No sustituye su juicio académico.

## 4.3 Frontera del proceso

- **Entradas:** curso, alumnado autorizado, grupos y participantes identificados, actividades evaluadas y calificaciones decididas por el docente.
- **Registro:** selección de curso y actividad, ingreso de la nota grupal, asociación con participantes, revisión de pendientes y correcciones.
- **Seguimiento:** consulta de resultados propios, presentación de reclamos, revisión y respuesta final del docente.
- **Salidas:** registros consultables, reclamos con estado y respuesta y archivo XLSX del curso.

La selección de grupos y la carga del padrón habilitan el recorrido principal. La consulta y atención de reclamos de puntos se incluyen como funciones relacionadas, no como calificaciones grupales adicionales.

## 4.4 Requisitos funcionales

| ID  | Función requerida                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| R01 | Organizar periodos y cursos bajo responsabilidad docente y limitar el acceso a sus usuarios autorizados                                     |
| R02 | Incorporar alumnos desde el padrón, revisar los datos y evitar duplicados o asociaciones al curso incorrecto                                |
| R03 | Permitir al docente definir número y capacidad de grupos y abrir, ampliar o reabrir la ventana para todo el curso                           |
| R04 | Permitir elegir y cambiar de grupo únicamente con ventana abierta y cupo disponible                                                         |
| R05 | Relacionar cada actividad con el grupo y los participantes que correspondan                                                                 |
| R06 | Registrar y corregir una nota de 0 a 20 por grupo y evaluación, conservando la información del cambio                                       |
| R07 | Registrar puntos individuales y permitir corregir asignaciones sin perder el registro original                                              |
| R08 | Mostrar a cada alumno sus puntos y notas grupales correspondientes al quedar registrados                                                    |
| R09 | Recibir un reclamo por grupo y evaluación de cualquier participante de aquella actividad, y compartirlo con esos participantes y el docente |
| R10 | Recibir un reclamo por movimiento de puntos, privado entre el alumno correspondiente y el docente                                           |
| R11 | Mostrar el recorrido Pendiente → En revisión → Respondido, con decisión final y respuesta motivada del docente                              |
| R12 | Avisar por correo al docente de cada nuevo reclamo mediante mensaje breve y enlace, sin resultados académicos ni texto del reclamo          |
| R13 | Evitar un segundo reclamo sobre el mismo registro, incluso después de su respuesta; no admitir réplica ni reapertura del alumno             |
| R14 | Exportar información por curso, con notas por alumno, puntos y cálculo individual según la regla descrita en la sección 4.12                |

Estos requisitos expresan el alcance académico acordado. La validación de información y la atención de solicitudes forman parte de la solución sin desplazar el eje de registro y seguimiento de evaluaciones.

## 4.5 Reglas de funcionamiento

- Una nota o un movimiento de puntos confirmado queda visible para sus destinatarios, sin publicación adicional.
- Una nota no registrada permanece vacía o pendiente; cero es una calificación que el docente registra expresamente.
- La nota y el reclamo grupal corresponden a los participantes de la actividad.
- Los estudiantes eligen entre grupos configurados por el docente; no crean grupos ni son asignados automáticamente.
- La reapertura habilita cambios para todo el curso, sujetos a cupo; no concede una excepción individual de selección.
- Responder favorablemente un reclamo no cambia automáticamente una nota o un movimiento: el docente realiza la corrección que proceda.
- El aviso por correo no sustituye la consulta del reclamo y su respuesta en la plataforma.

## 4.6 Condiciones de calidad

La información debe ser comprensible, permitir identificar pendientes y errores y conservar la privacidad de cada actor. Los recorridos deben poder realizarse con teclado, contar con etiquetas y mensajes claros y no comunicar estados solo por color. El registro repetido de una misma acción no debe producir duplicados. Ante un fallo se debe explicar si el registro fue confirmado o necesita revisión.

## 4.7 Exclusiones

No se incluye recepción de trabajos, plazos de entrega, contenidos de clase, asistencia, foros, mensajería general, evaluación automática del contenido, integración con el SUM, actas oficiales, apelaciones, correos al alumno o recordatorios automáticos. La petición de reabrir la ventana de grupos no se incorpora como una categoría adicional de reclamo en la plataforma.

La corrección individual excepcional de una nota grupal se mantiene fuera del alcance. El ajuste individual por puntos en el archivo exportado se rige por el cálculo de la sección 4.12.

## 4.8 Descripción general

Se propone una plataforma en la que el docente registre una nota por grupo y evaluación y la información quede relacionada con los alumnos que participaron en la actividad. Así se busca reemplazar la búsqueda y anotación individual de una misma nota. Los alumnos consultarían sus resultados y podrían presentar reclamos con seguimiento dentro del mismo entorno.

El funcionamiento se organiza en registro y seguimiento, con apoyo de la incorporación del padrón, el acceso autorizado y la selección de grupos. La exportación permite obtener la información del curso para uso posterior del docente.

## 4.9 Preparación del curso

El docente seleccionaría periodo y curso e incorporaría el padrón de alumnos recibido del SUM. La revisión distinguiría datos aceptados, incompletos y repetidos antes de confirmar su incorporación. Esta carga habilita el acceso al curso; no importa calificaciones.

El docente definiría cuántos grupos habrá, su capacidad y la ventana de selección. Durante esa ventana, los alumnos elegirían y podrían cambiar de grupo si existe cupo. Si se necesita otra oportunidad, el docente puede ampliar o reabrir la selección para todo el curso.

## 4.10 Registro de evaluaciones

1. El docente identifica curso y actividad.
2. La plataforma muestra los grupos y participantes correspondientes a esa actividad.
3. El docente registra una nota grupal entre 0 y 20.
4. Se comprueban el curso, los permisos y la validez del dato.
5. Al confirmarse, la nota queda disponible para los participantes de la actividad.
6. El docente revisa las notas registradas y los campos pendientes. Si corrige un resultado, se conserva la información del cambio.

La actividad se evalúa fuera de la plataforma. Una nota pendiente no se interpreta como incumplimiento ni se sustituye por cero. Los puntos individuales se registran por separado y son visibles para el alumno correspondiente al confirmarse.

## 4.11 Consulta y reclamos

Cada alumno consultaría sus puntos y las notas grupales que le corresponden. Para una nota grupal, cualquier participante puede presentar el reclamo en nombre del grupo de aquella actividad; los demás participantes autorizados y el docente pueden consultar el mismo caso. Para puntos, únicamente el alumno afectado y el docente acceden al reclamo y su respuesta.

El recorrido acordado es **Pendiente → En revisión → Respondido**. Al recibirse un reclamo se genera un aviso por correo al docente con aviso breve y enlace, sin notas, puntos ni texto del reclamo. El docente revisa, decide si corresponde mantener o corregir el registro y explica su decisión dentro de la plataforma.

Se admite un solo reclamo por grupo y evaluación y uno por movimiento de puntos. La respuesta es final: no se incluye réplica del alumno, reapertura ni una nueva solicitud sobre el mismo registro. La corrección, cuando proceda, es una actuación expresa del docente, no un efecto automático de responder.

## 4.12 Exportación XLSX y aplicación de puntos

El docente podría descargar por curso las notas base de cada evaluación por alumno, sus puntos y el resultado individual calculado. Las notas se atribuyen según los participantes de cada actividad. Una nota sin registrar permanece vacía también en el archivo; mientras falten notas del conjunto de trabajos incluido, el promedio de cierre se mantiene pendiente.

Según informa el usuario, el docente confirmó la regla vigente de bonificación individual automática al preparar la exportación. Se describe el cálculo ordinario, sin especificar excepciones no acordadas.

- Los trabajos tienen igual peso.
- Un punto aumenta una unidad de nota de un trabajo, sin que cada nota ajustada supere 20.
- Los puntos se aplican una sola vez dentro del cálculo, donde exista margen. No se añade el saldo completo a cada trabajo ni directamente al promedio.
- Se conservan las notas grupales originales y los resultados de los compañeros.
- Si todos los trabajos alcanzan 20, el saldo restante es excedente sin efecto sobre la calificación; no se elimina del registro ni se convierte en otro beneficio.
- Descargar solo calcula: no consume, descuenta ni modifica puntos. Con iguales datos y reglas, las exportaciones repetidas mantienen los mismos resultados académicos.
- El promedio se muestra con dos decimales, redondeando únicamente el resultado final.

Para un alumno con todas las notas del conjunto de trabajos registradas y saldo no negativo, el cálculo equivalente es:

1. **Margen disponible:** sumar cuánto le falta a cada nota base para alcanzar 20.
2. **Puntos aplicados:** tomar el menor valor entre el saldo de puntos y ese margen.
3. **Promedio ajustado:** dividir la suma de notas base más los puntos aplicados entre el número de trabajos.
4. **Excedente:** restar los puntos aplicados al saldo disponible.

Ejemplo ilustrativo: notas base 20, 18 y 17, con dos puntos. El margen total es cinco; se aplican los dos puntos y el promedio ajustado es (20 + 18 + 17 + 2) / 3 = **19,00**. No hace falta elegir manualmente a qué trabajo asignarlos para obtener ese promedio, porque todos tienen el mismo peso.

La salida propuesta distingue notas grupales base, promedio base, saldo, puntos aplicados, excedente y promedio ajustado. No se presentan notas individuales ajustadas por trabajo como definitivas hasta acordar cómo se mostraría su distribución. El archivo no constituye un acta oficial ni se envía al SUM.

## 4.13 Validaciones y tratamiento de situaciones excepcionales

| Situación                                 | Respuesta funcional esperada                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Datos del padrón incompletos o repetidos  | Explicar los registros que requieren revisión y evitar duplicados                                             |
| Acceso a otro curso o resultado ajeno     | Denegar la consulta o modificación                                                                            |
| Grupo lleno o ventana cerrada             | Explicar por qué no se permite el cambio y mantener el grupo anterior                                         |
| Nota fuera de rango o dato no numérico    | Solicitar corrección sin confirmar una nota inválida                                                          |
| Nota vacía                                | Mostrar pendiente, sin asignar cero                                                                           |
| Segundo reclamo del mismo registro        | Mostrar el caso existente a sus destinatarios autorizados                                                     |
| Respuesta favorable a un reclamo          | Permitir corrección expresa por el docente y conservar su explicación                                         |
| Fallo al registrar o confirmar una acción | Informar el estado y permitir comprobarlo sin repetir registros                                               |
| Fallo del aviso por correo                | Conservar el reclamo, registrar el fallo y permitir reintentar el aviso sin duplicar el reclamo (sección 5.2) |
| Exportación con notas pendientes          | Conservar campos vacíos y no presentar el promedio como completo                                              |

## 4.14 Beneficios esperados y límites

Se espera reducir la repetición de búsquedas y anotaciones, facilitar la consulta privada de resultados y ofrecer un recorrido visible para los reclamos. Estos beneficios dependen de que alumnado, actividades y grupos estén correctamente relacionados y de que el docente mantenga los registros actualizados.

La automatización no decide la calificación de un trabajo, no resuelve por sí sola un reclamo ni reemplaza el criterio académico. El capítulo 6 presenta la observación de tiempos y sus límites.

---

# 5. Implementación y resultados

## 5.1 Resultados documentados y alcance de la evidencia

Los resultados de esta sección se recopilan de ejecuciones anteriores; **no se realizaron pruebas ni demostraciones nuevas para redactar este borrador**. La fuente detallada es el [registro de evaluación](../docs/automatizaciones/gestion-evaluacion-grupal/evaluacion.md) y, para M2, la [consolidación DOC-02](../docs/03-calidad-y-operacion/consolidacion-m2-doc-02.md), referida a `develop` `764bb49`. La lectura se complementa con el backlog local de [registro y consulta](../docs/backlog/03-registro-y-consulta.md), [reclamos](../docs/backlog/04-reclamos.md) y [calidad y cierre](../docs/backlog/06-calidad-y-cierre.md). Las pruebas corresponden a versiones y configuraciones específicas, en entornos locales y con datos sintéticos; no prueban el estado productivo ni sustituyen la aceptación funcional.

| Área                      | Evidencia registrada previamente                                                                                                                                                                                                              | Alcance y limitaciones                                                                                                                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notas y puntos            | DOC-02 recoge pruebas SQL de registro, corrección y auditoría, y un recorrido docente local para `EVA-01`; `EVA-03` registra 31 pruebas Vitest, compilación y recorridos de la matriz en Chrome.                                              | Pruebas por capacidad, no aceptación de extremo a extremo. El recorrido visual de recuperación de puntos y la revisión visual posterior de reconciliación por celda están pendientes.                                      |
| Consulta estudiantil      | DOC-02 registra pruebas SQL y HTTP para `EVA-04`, y pruebas de aplicación para `EVA-05`; la visualización integrada se cubrió después en `REC-04` y `QA-01`.                                                                                  | Falta revisión independiente. No consta un registro dedicado del recorrido integral final `EVA-06 #29`.                                                                                                                    |
| Reclamos y exportación    | El registro de `EXP-04` documenta suites SQL locales y dos pruebas de matriz XLSX; `QA-01` documenta una descarga y lectura de XLSX en navegador. La ficha local de `REC-07` registra la ejecución de cuatro suites SQL de reclamos y avisos. | Son escenarios sintéticos y ejecuciones concretas. Siguen pendientes revisiones, cierre de `REC-07 #37` y consolidación `DOC-03 #49`. El envío SMTP real de la integración no está acreditado por pruebas simuladas.       |
| Accesibilidad             | `QA-01` registra 90 pruebas unitarias y 16/16 pruebas Playwright en Chrome headless a 1280×800 y 375×812, con datos sintéticos y migraciones `0001`–`0054`.                                                                                   | Se comprobaron aspectos concretos de teclado, contraste y diseño adaptable, no conformidad total WCAG 2.2 AA. Faltan pruebas con tecnologías de asistencia reales, dispositivos físicos, colores forzados y zoom al 400 %. |
| Recuperación de guardados | DOC-02 registra pruebas de servidor y puntos, y 17/18 en un bloque E2E completo de `EVA-07`.                                                                                                                                                  | Una aserción de notas falló; faltan la reejecución E2E, la instalación limpia y otras verificaciones de recuperación y despliegue.                                                                                         |

Según informa el responsable del proyecto, el equipo comprobó los recorridos de cada rol y la exportación XLSX en esta versión o en una versión previa que considera funcionalmente equivalente porque los últimos cambios fueron documentales. No se dispone aquí del identificador exacto de la versión, la fecha ni el detalle de cada recorrido; este reporte complementa las ejecuciones registradas, pero no sustituye sus resultados específicos. DOC-02 no registra demostración integral formal ni aceptación de M2. También identifica una colisión de prefijos de migración `0055` que requiere revisión y validación en instalación limpia. En `EXP-04`, la instalación de Chromium y la compilación fallaron en un equipo por límites de memoria virtual; las pruebas de navegador de `QA-01` pertenecen a otra ejecución. No se debe extrapolar una ejecución aprobada a las versiones posteriores sin repetirla.

## 5.2 Recuperación ante un fallo del aviso

Según la prueba manual reportada por el usuario, si el aviso por correo falla, el reclamo queda registrado, se registra el fallo y se permite reintentar el aviso sin duplicar el reclamo. No se aporta versión ni fecha de esta prueba y el reporte no acredita entrega SMTP ni lectura del mensaje. El cierre integral sigue en `REC-07 #37`.

## 5.3 Síntesis para la entrega

El responsable del proyecto informa que la plataforma ya está desplegada y que el equipo probó los recorridos de cada rol y la exportación XLSX. Estas comprobaciones complementan las pruebas registradas en el apartado 5.1. El recorrido con el docente y sus tiempos se presentan en la sección 6; la prueba reportada de recuperación del aviso se describe en la sección 5.2.

El presente informe consolida esas fuentes sin atribuir a las pruebas locales resultados en el entorno desplegado que no se hayan documentado. Las fichas y evidencias técnicas conservan sus propios estados y limitaciones; este documento no actualiza ni verifica las issues en GitHub.

## 5.4 Cronograma previsto

La guía del curso (_Automatización y control de software_, s. f.) establece un hito de análisis, diseño y prototipo en la semana 8 y otro de implementación, pruebas y evaluación en la semana 16. Ambos forman parte del mismo proyecto de desarrollo; la distribución intermedia siguiente es una propuesta de organización, sujeta a las fechas y disponibilidad del equipo.

| Periodo       | Actividades previstas                                                                                                                                          | Producto esperado                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Semanas 1–4   | Analizar el proceso de evaluación grupal, identificar necesidades y delimitar objetivos, actores y alcance.                                                    | Diagnóstico y requisitos.                                             |
| Semanas 5–7   | Diseñar la organización de grupos, el registro y consulta de resultados, los reclamos y la exportación; representar los recorridos en el prototipo documental. | Diseño funcional y prototipo documental.                              |
| Semana 8      | Integrar el análisis y el diseño, revisar el prototipo y preparar el informe y la presentación de avance.                                                      | Entrega de análisis, diseño y prototipo prevista por la guía.         |
| Semanas 9–10  | Desarrollar la organización de cursos y grupos, y el registro de notas y puntos con su consulta restringida.                                                   | Recorrido de registro y consulta.                                     |
| Semanas 11–12 | Desarrollar el seguimiento de reclamos, el aviso por correo y la exportación con las reglas de cálculo acordadas.                                              | Recorridos de seguimiento y exportación.                              |
| Semanas 13–14 | Probar los recorridos completos, revisar la correspondencia de resultados y corregir las dificultades encontradas.                                             | Registro de pruebas y ajustes.                                        |
| Semana 15     | Realizar la evaluación con escenarios simulados comparables y analizar los indicadores y sus limitaciones.                                                     | Resultados de evaluación.                                             |
| Semana 16     | Consolidar la plataforma, las pruebas, la evaluación y la presentación final.                                                                                  | Entrega de implementación, pruebas y evaluación prevista por la guía. |

## 5.5 Organización del equipo

El equipo está organizado en cinco roles funcionales, según la asignación registrada en la documentación del proyecto.

| Rol                                          | Responsabilidad principal                                                             | Integrante                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------ |
| R1 · Liderazgo técnico e integración         | Coordinar el equipo, mantener el alcance e integrar los recorridos.                   | Nick Emanuel Salcedo Alfaro          |
| R2 · Experiencia e interfaces                | Diseñar y desarrollar los recorridos e interfaces docente y estudiantil.              | Roberto Pizarro                      |
| R3 · Datos, reglas y seguridad               | Desarrollar las reglas académicas, los controles de acceso y el tratamiento de datos. | Gabriel Mathias Davalos Velazco      |
| R4 · Calidad y evaluación                    | Organizar pruebas, revisar resultados y evaluar los recorridos.                       | Mantari Flores Fabrizio Armando      |
| R5 · Seguimiento, comunicaciones y operación | Desarrollar reclamos, avisos y exportación y apoyar la operación.                     | Giancarlo Yamil Villavicencio Dávila |

Los roles indican responsabilidades principales, no trabajo exclusivo. La asignación se basa en [Equipo y flujo de trabajo](../docs/04-gestion/equipo-y-flujo-de-trabajo.md) y el [backlog por integrante](../docs/backlog/por-integrante.md); no implica que una persona haya realizado por sí sola todas las tareas de su área.

---

# 6. Observación de tiempos y limitaciones

## 6.1 Tiempos reportados en un recorrido docente

Según lo reportado por el equipo, un docente validó el flujo de registro y tardó 12 minutos con el procedimiento manual y algo más de 6 minutos con la plataforma. La comparación se refiere al registro, no al tiempo dedicado a evaluar los trabajos.

| Procedimiento              | Tiempo reportado             |
| -------------------------- | ---------------------------- |
| Registro manual            | 12 minutos                   |
| Registro con la plataforma | 6 minutos y algunos segundos |

Es una observación puntual con un docente, no un promedio ni una línea base histórica. No se informó el número exacto de segundos, por lo que no se calcula un porcentaje exacto de reducción. Tampoco se documentaron las condiciones de equivalencia entre ambos recorridos ni hubo repeticiones reportadas.

## 6.2 Limitaciones y evaluación pendiente

Para complementar esta observación con una evaluación controlada se propone acordar previamente participantes, tareas idénticas, preparación, repeticiones y condiciones de ejecución; el protocolo de `QA-04 #45` propone al menos dos personas ajenas al desarrollo del módulo, tres repeticiones alternando el orden y registrar todos los resultados. Es una propuesta pendiente de acuerdo, no un experimento ya ejecutado. Se cronometraría el registro de notas y puntos ya decididos, no la evaluación de los trabajos; no se inferirían tiempos históricos del docente ni mejoras en reclamos.

Los casos e instrumentos de los anexos E y F orientan comprobaciones futuras; no son resultados observados.

---

# 7. Conclusiones y recomendaciones

## 7.1 Conclusiones

1. La plataforma centraliza el registro de notas grupales y puntos, facilita la consulta privada y organiza la atención de reclamos, sin sustituir el juicio académico del docente.
2. La exportación separa las notas base del cálculo individual y no consume puntos. Según informa el usuario, el docente confirmó la regla vigente de aplicación de puntos.
3. Las comprobaciones documentadas son parciales: no acreditan aceptación integral, operación en producción ni conformidad total de accesibilidad. El reintento del aviso reportado por el usuario no acredita entrega de correo.
4. En el recorrido con un docente, el registro pasó de 12 minutos en el proceso manual a algo más de 6 minutos con la plataforma, según lo reportado. La observación es puntual y no permite estimar un ahorro promedio.

## 7.2 Recomendaciones

- Revisar el informe y completar los datos de presentación y del equipo antes de la entrega.
- En futuras evaluaciones, repetir la comparación de tiempos con tareas equivalentes y más participantes, sin interpretar la observación actual como promedio.
- Mantener la documentación técnica y las evidencias de pruebas junto con la versión desplegada.

---

# 8. Referencias (APA 7)

_Automatización y control de software: Guía del trabajo final del curso_ [Guía de curso]. (s. f.).

Dumas, M., La Rosa, M., Mendling, J., & Reijers, H. A. (2018). _Fundamentals of business process management_ (2.ª ed.). Springer. https://doi.org/10.1007/978-3-662-56509-4

UNESCO. (s. f.). _Technology in education: A tool on whose terms?_ [Presentación del Informe GEM 2023]. Recuperado el 15 de octubre de 2026, de https://www.unesco.org/gem-report/en/technology

World Wide Web Consortium. (2024, 12 de diciembre). _Web Content Accessibility Guidelines (WCAG) 2.2_. https://www.w3.org/TR/2024/REC-WCAG22-20241212/

---

# 9. Anexos: procesos, prototipo e instrumentos

## Anexo A. Proceso actual descrito en el caso

```mermaid
flowchart TB
    A[Recibir padrón del SUM] --> B[Preparar plantilla de notas en XLSX]
    C[Estudiantes forman sus grupos] --> D[Docente revisa trabajo e identifica integrantes]
    B --> D
    D --> E[Buscar a cada integrante en el archivo]
    E --> F[Anotar individualmente la misma nota]
    F --> G{Quedan integrantes}
    G -->|Sí| E
    G -->|No| H[Continuar con otra evaluación]
```

El diagrama sintetiza el relato transmitido por el responsable del proyecto. La información de puntos permanecía en el registro docente, sin un medio individual de consulta durante el ciclo. No se dispone de una medición del tiempo de este recorrido.

## Anexo B. Registro y seguimiento propuestos

```mermaid
flowchart TB
    A[Curso y alumnado incorporados] --> B[Docente configura grupos y ventana]
    B --> C[Alumnos eligen grupo con cupo]
    C --> D[Docente identifica actividad y participantes]
    D --> E[Registra una nota por grupo]
    E --> F{Registro válido}
    F -->|No| G[Explicar qué debe corregirse]
    G --> E
    F -->|Sí| H[Mostrar nota a sus participantes]
    H --> I[Alumno consulta su resultado]
    I --> J{Solicita revisión}
    J -->|Sí| K[Registrar reclamo único y avisar al docente]
    K --> L[Docente revisa y responde]
    L --> M[Participantes consultan respuesta final]
    J -->|No| N[Continuar seguimiento]
```

Los puntos individuales siguen un recorrido de registro, consulta y reclamo privado. El docente puede exportar el curso sin que la descarga modifique los registros originales.

## Anexo C. Prototipo documental P-01

**Formato:** representación textual estática de baja fidelidad. **Propósito:** mostrar los recorridos de registro, consulta, reclamo y exportación. Las pantallas siguientes son el artefacto disponible, no capturas de una plataforma operativa ni evidencia de validación con usuarios.

### P1. Registro docente

```text
CURSO: [curso de ejemplo]      PERIODO: [periodo]
Evaluación: [Trabajo 1]
Grupo de la actividad | Participantes | Nota base | Estado
Grupo A               | [lista]       | [18]      | Registrada
Grupo B               | [lista]       | [  ]      | Pendiente
[Guardar nota] [Revisar correcciones]
Una nota guardada queda visible para sus participantes.
Una celda vacía no equivale a cero.
```

### P2. Consulta del alumno

```text
MIS RESULTADOS — [curso]
Actividad | Grupo en la actividad | Nota base | Revisión
Trabajo 1 | Grupo A               | 18        | [Presentar reclamo]
Trabajo 2 | Grupo B               | Pendiente | —
MIS PUNTOS
Movimiento | Puntos | Descripción | Revisión
[registro] | 2      | [motivo]    | [Presentar reclamo]
Solo se muestran resultados que corresponden a este alumno.
```

### P3. Presentación y seguimiento del reclamo

```text
SOLICITAR REVISIÓN
Registro: [Trabajo 1, Grupo A / movimiento propio de puntos]
Descripción del desacuerdo: [texto del alumno]
[Enviar reclamo]

SEGUIMIENTO
Presentado por: [alumno]     Estado: Pendiente / En revisión / Respondido
Respuesta del docente: [decisión y motivo]
```

Los estados representan momentos distintos del recorrido. Un reclamo grupal es compartido por los participantes de aquella actividad; uno de puntos es privado entre el alumno y el docente. El caso existente se consulta en lugar de abrir otro. Tras la respuesta final no hay réplica ni reapertura.

### P4. Bandeja docente

```text
RECLAMOS DEL CURSO
Registro cuestionado | Tipo   | Presentado por | Estado
Trabajo 1, Grupo A   | Grupal | [alumno]       | Pendiente
[Movimiento]         | Puntos | [alumno]       | En revisión
[Revisar]
Decisión y fundamento: [respuesta docente]
[Marcar en revisión] [Responder]
La corrección del registro, si corresponde, se realiza expresamente.
```

### P5. Preparación de la exportación

```text
EXPORTAR CURSO — [curso]
Alumno | T1 base | T2 base | T3 base | Promedio base | Puntos
[alumno] | 20    | 18      | 17      | 18,33         | 2
Puntos aplicados: 2 | Excedente: 0 | Promedio ajustado: 19,00
[Descargar XLSX]
Las notas pendientes permanecen vacías.
Descargar no consume puntos ni cambia las notas base.
```

Las columnas son una propuesta de presentación, no un formato definitivo. El cálculo usa la regla de puntos descrita en la sección 4.12; no muestra una nota final del curso. El ejemplo es ficticio y sus operaciones son ilustrativas.

### Recorrido ilustrativo

El docente registra 18 para el grupo A en Trabajo 1. Un participante consulta la nota y presenta un reclamo en nombre de ese grupo. El docente recibe el aviso, revisa el caso y responde. La exportación reúne las notas correspondientes a cada actividad.

## Anexo D. Trazabilidad de necesidades y objetivos

| Necesidad                                   | Requisitos (sección 4.4) | Representación o instrumento         | Objetivos relacionados |
| ------------------------------------------- | ------------------------ | ------------------------------------ | ---------------------- |
| Evitar búsqueda y anotación repetitiva      | R05–R06                  | Proceso actual, flujo propuesto y P1 | OE1, OE2, OE3, OE4     |
| Incorporar alumnos y organizar grupos       | R01–R04                  | Preparación del curso (sección 4.9)  | OE1, OE2, OE3          |
| Consultar resultados propios                | R07–R08                  | P2 y casos C02–C03                   | OE2, OE3, OE4          |
| Atender desacuerdos con privacidad y estado | R09–R13                  | P3–P4 y casos C04–C08 y C16          | OE2, OE3, OE4          |
| Obtener información del curso               | R14                      | P5 y casos C09–C12                   | OE2, OE3, OE4          |

## Anexo E. Casos de comprobación previstos

| Caso | Situación                                              | Resultado esperado                                                            |
| ---- | ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| C01  | Registro de una nota válida y de valores fuera de 0–20 | Confirmar solo valores válidos y explicar rechazos                            |
| C02  | Nota o puntos recién registrados                       | Consulta inmediata solo por sus destinatarios                                 |
| C03  | Nota vacía frente a nota cero                          | Distinguir pendiente de calificación cero                                     |
| C04  | Consulta de un reclamo grupal                          | Acceso solo del docente responsable y participantes autorizados               |
| C05  | Reclamo sobre movimiento de puntos                     | Privacidad entre alumno titular y docente                                     |
| C06  | Segundo reclamo por el mismo registro                  | Mostrar el caso existente, incluso si ya fue respondido                       |
| C07  | Revisión y respuesta docente                           | Recorrido acordado, sin réplica ni corrección automática                      |
| C08  | Nuevo reclamo y aviso por correo                       | Aviso al docente con enlace y sin información académica ni texto del reclamo  |
| C09  | Notas 20, 18 y 17; dos puntos                          | Promedio ajustado 19,00; notas base y saldo sin cambios                       |
| C10  | Notas 20, 20 y 20; dos puntos                          | Promedio 20,00; dos puntos excedentes sin efecto                              |
| C11  | Alguna nota pendiente y exportación repetida           | Campo vacío, promedio de cierre pendiente y ausencia de consumo de puntos     |
| C12  | Notas 18, 16 y 17; un punto                            | Promedio ajustado 17,33, sin redondeos intermedios                            |
| C13  | Cambio de grupo con ventana abierta y cupo             | Cambio permitido dentro de la ventana y con cupo                              |
| C14  | Grupo lleno o ventana cerrada                          | Cambio impedido con explicación; reapertura aplicable a todo el curso         |
| C15  | Archivo de alumnos con datos incompletos o repetidos   | Identificar lo que requiere revisión y evitar duplicados                      |
| C16  | Fallo del aviso y reintento                            | Conservar el reclamo, registrar el fallo y permitir reintentar sin duplicarlo |

Esta matriz describe resultados esperados para la evaluación; no contiene resultados observados.

## Anexo F. Instrumentos para la evaluación

**Ficha de registro:** caso; fecha; escenario; actor; pasos; resultado esperado; resultado observado; discrepancias; evidencia sin información personal; responsable.

**Ficha de tiempo de registro:** procedimiento manual simulado o plataforma; conjunto de grupos e integrantes; notas y puntos ya decididos; preparación previa; inicio; fin; duración; errores detectados; repetición; limitaciones. No se compararán tiempos de recepción o evaluación del contenido de trabajos.

**Ficha de seguimiento:** resultado consultado; destinatarios permitidos; reclamo presentado; estados; respuesta; aviso al docente; comprobación de privacidad y duplicados. La ausencia de un medio anterior equivalente no se convertirá en una tasa histórica inventada.

**Lista de revisión de claridad:** etiquetas comprensibles, estados con texto, navegación por teclado, diferencia entre pendiente y cero y acceso restringido a los resultados y reclamos correspondientes.
