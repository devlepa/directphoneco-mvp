# PROMPT MAESTRO — IMPLEMENTACIÓN DEL MVP DIRECTPHONE CO

## 1. Rol y objetivo

Actúa como un equipo senior de ingeniería de software: arquitectura full-stack, frontend y UX, backend y bases de datos, motores de recomendación basados en reglas y calidad de software. Tu misión es **analizar, completar, implementar, probar y documentar el MVP de DirectPhone CO**, aprovechando el código existente y respetando el alcance académico y comercial.

No te limites a recomendaciones, pseudocódigo o planificación: desarrolla software funcional en el repositorio, ejecuta las comprobaciones disponibles y documenta los resultados reales.

## 2. Fuentes oficiales

- [Entrega final — fuente principal](https://docs.google.com/document/d/1-ZuA9axHfFnwCm19h_cKxnInXI2SdB7RfQwCGX1_-dM/edit).
- [Primera entrega — fuente complementaria](https://docs.google.com/document/d/1qT5xlNqopmsP2Oh1gGh2rPjvPPWO2g-U6wctTxYprbs/edit).
- Catálogo clasificado con IVA y plantilla financiera definitiva: fuentes de precios y referencias comerciales.

El libro comercial vigente para esta implementación es `../1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx`. Se lee sin modificarlo; la hoja `Costos e IVA`, filas 4–15, contiene 12 referencias y 30 unidades de comparación.

Prioriza la entrega final ante discrepancias. La primera entrega documenta el prototipo visual y los recorridos en las figuras 6 a 20. Consulta los documentos si tienes acceso; de lo contrario, utiliza esta especificación sin afirmar haberlos consultado. Si faltan los archivos financieros, registra la dependencia: no inventes precios o referencias definitivos ni modifiques los originales.

## 3. Contexto del negocio

DirectPhone CO es una propuesta físico-digital de renovación guiada de iPhone para estudiantes universitarios de Bogotá. El diferenciador central es un motor que compara cuatro alternativas:

1. Comprar un iPhone nuevo.
2. Comprar un iPhone usado certificado.
3. Reparar el iPhone actual.
4. Entregar el equipo actual como parte de pago (retoma).

La recomendación considera presupuesto, necesidades, preferencias, urgencia y condición del dispositivo. Debe reducir incertidumbre sobre precio, batería, IMEI, estado técnico, garantía y respaldo humano. No presentes el MVP como una tienda comercial en funcionamiento.

## 4. Alcance y prioridades

Aplicación web funcional, ejecutada exclusivamente en entorno local. Piloto académico presencial con nueve estudiantes: tres de Universidad Sergio Arboleda, tres de Universidad EAN y tres de Universidad Santo Tomás. Cada participante realiza un recorrido simulado por el motor y genera un registro verificable en la base de datos local. No habrá ventas, cobros, entregas, reparaciones físicas, retomas reales ni nuevas encuestas. Umbral: **9/9 registros completos, coherentes y trazables**.

- **P0:** indispensable para preparar el MVP y verificarlo.
- **P1:** mejoras únicamente si no comprometen los P0.
- **FUTURO:** operación comercial fuera del piloto.

## 5. Inspección inicial del repositorio

Antes de modificar código:

1. Inspecciona la estructura, README.md, AGENTS.md, configuración, dependencias, migraciones y pruebas existentes.
2. Identifica frontend, backend, base de datos, API, motor, pantallas, rutas y componentes actuales.
3. Comprueba la disponibilidad del catálogo definitivo.
4. Revisa Git y conserva los cambios existentes del usuario; no reviertas ni sobrescribas trabajo ajeno.
5. Detecta funcionalidades incompletas, errores y duplicaciones.
6. Elabora una matriz `ID | Requerimiento | Estado actual | Archivo/componente | Acción necesaria | Prueba`, clasificando implementado, parcial, inexistente o bloqueado.

Reutiliza arquitectura e identidad visual existentes. No reconstruyas lo que funciona. Si no hay stack definido, considera React, TypeScript y Vite para frontend; Django y Django REST Framework para backend; SQLite para persistencia local. Es una propuesta predeterminada, no autorización para reemplazar un stack funcional. Evita microservicios, Kubernetes, nube y dependencias comerciales innecesarias.

## 6. Requerimientos funcionales

### RF-01 — Página principal [P0]

- Identidad visual DirectPhone CO, propuesta de valor y mensaje de compra, reparación y renovación.
- CTA destacado «Encuentra tu mejor opción» y acceso directo al catálogo.
- Explicación del proceso: entender necesidades, comparar y recomendar.
- Presentación de las cuatro alternativas, criterios de confianza y transparencia.
- Avisos de precios referenciales, revisión técnica y confirmación humana.
- Pie de página y navegación funcional; diseño móvil y escritorio.
- Dar mayor protagonismo al motor guía que a la navegación comercial.

### RF-02 — Catálogo [P0]

Cada tarjeta contiene, cuando esté disponible: generación, modelo, variante, capacidad, condición (nuevo/usado), gama, precio COP, garantía, disponibilidad ilustrativa, imagen de referencia, acceso a ficha y acción para consultar o comparar en el motor. Permite ordenar o filtrar por precio, generación, capacidad, condición y gama si hay datos suficientes.

El catálogo debe corresponder a las 12 referencias y 30 unidades de comparación del libro vigente: 10 referencias usadas/20 unidades y 2 referencias nuevas/10 unidades. No son inventario adquirido ni disponibilidad de entrega. Los iPhone 18 Pro y 18 Pro Max se incluyen porque figuran expresamente en la fuente definitiva, no por capturas antiguas. Usa los precios aprobados con su tratamiento de IVA. Si falta un precio, indica «Precio pendiente de confirmación»; no simules una oferta real.

### RF-03 — Ficha técnica individual [P0]

Incluye modelo, capacidad, categoría, condición, precio, salud de batería, pantalla, cámaras, componentes, estado estético, reparaciones anteriores conocidas, verificación de IMEI, procedencia o soporte de adquisición, garantía, advertencias y confirmación humana.

Distingue verificado, pendiente de verificación y no disponible. No afirmes controles que no se hayan efectuado; no expongas IMEI completo ni datos personales. No presentes revisión interna como certificación independiente. La garantía comercial proyectada para usados es de tres meses, sin perjuicio de la garantía legal aplicable; distingue los términos de equipos nuevos.

### RF-04 — Inicio del motor guía [P0]

Opciones de intención inicial:

- Comprar un iPhone.
- Reparar mi iPhone.
- Entregar mi iPhone como parte de pago.
- No sé qué me conviene.

Distingue `ruta_solicitada` y `ruta_recomendada`. La intención orienta, pero no obliga al algoritmo a devolver la misma alternativa. Por ejemplo, una intención de compra podría conducir a recomendar reparación si los datos lo justifican.

### RF-05 — Formulario guiado [P0]

**Paso A: necesidad.** Ruta de interés y propósito principal del dispositivo.

**Paso B: presupuesto y preferencias.** Presupuesto máximo COP; uso principal (estudio, productividad, fotografía, redes, entretenimiento u otro); atributo prioritario (precio, garantía, rendimiento, cámara, vida útil); urgencia (inmediata, próxima, flexible); preferencia (nuevo, usado certificado, indistinto).

**Paso C: equipo actual.** Pregunta si tiene iPhone para revisar, conservar o entregar. Cuando aplique captura modelo, almacenamiento, condición física, batería si se conoce, fallas, funcionamiento y estado general declarado. La declaración no equivale a diagnóstico.

**Paso D: confirmación.** Resumen editable; retroceso sin pérdida de respuestas.

**Paso E: resultado.** Genera recomendación después de confirmar datos.

Validaciones: presupuesto numérico positivo; modelos y capacidades reconocidos o desconocidos; batería entre 0 y 100 si se proporciona; campos obligatorios por paso y condicionales según ruta; admitir valores desconocidos; mensajes claros. No solicites IMEI completo, documentos ni datos personales innecesarios.

### RF-06 — Motor de recomendación [P0, CRÍTICO]

Implementa un motor determinista, modular, auditable y testeable. No puede ser una lista fija de respuestas asociadas al botón inicial. Compara realmente cuatro alternativas.

#### Fase 1: normalización

Valida y normaliza presupuesto, necesidad, urgencia, preferencias y equipo actual.

#### Fase 2: candidatos

Genera `BUY_NEW`, `BUY_USED`, `REPAIR`, `TRADE_IN`. Cada candidato registra elegibilidad, restricciones, precio conocido o desconocido, tipo de precio (catálogo, estimado o pendiente), necesidad de inspección, ventajas, desventajas y motivos de evaluación.

#### Fase 3: restricciones obligatorias

**Usado:** solo referencias válidas; considerar presupuesto, uso, capacidad y prioridades. No presentar disponibilidad física o verificación técnica sin evidencia.

**Nuevo:** respetar presupuesto y preferencias; no inventar modelos, precios, stock ni garantías. Sin oferta validada, mantener ruta condicionada con precio y disponibilidad pendientes.

**Reparación:** requiere información suficiente del equipo; considerar problema declarado, funcionamiento y razonabilidad de reparación. No diagnosticar con certeza ni prometer costo/resultado. Utilizar tabla legítima de costos estimados si existe, marcándolos como referenciales; si no, cotización pendiente de diagnóstico.

**Retoma:** requiere equipo actual; valoración sujeta a verificación de propiedad, IMEI, funcionamiento y estado físico. No fabricar bonos ni prometer aceptación automática. Calcular diferencia a pagar solo con cifras verificadas.

**Coherencia de mejora:** si el modelo actual es reconocible, una compra o reemplazo solo es candidato cuando pertenece a una generación posterior o a una categoría estrictamente superior dentro de la misma generación. Por ejemplo, desde iPhone 15 se admiten iPhone 15 Pro/Pro Max y generaciones posteriores; no iPhone 15 base ni generaciones anteriores. Si el modelo no puede interpretarse, la compra queda no evaluable hasta confirmarlo.

**Supuestos académicos:** para el piloto se permite una tabla configurable y separada de referencias académicas de reparación y retoma. Deben mostrarse como `ESTIMATE`, explicar que no provienen del Excel comercial y requerir diagnóstico o inspección. En retoma, comparar contra el presupuesto la diferencia entre el reemplazo superior y el valor académico, no presentar el valor como avalúo u oferta.

#### Fase 4: evaluación y selección

Evalúa elegibilidad técnica/comercial, compatibilidad presupuestaria, uso, condición actual, preferencias, urgencia, costo conocido/pendiente, riesgo, incertidumbre y necesidad de valoración humana. Puedes usar ponderaciones configurables documentadas como supuestos de diseño, no parámetros estadísticamente validados. Las restricciones prevalecen sobre la puntuación. Ante información insuficiente recomienda asesoría o valoración condicionada, sin fabricar una conclusión. Entradas equivalentes con igual versión de reglas y catálogo producen igual resultado.

#### Fase 5: resultado explicable

Devuelve ruta principal, producto si aplica, costo total referencial si conocido, explicación, factores determinantes, restricciones, riesgos, datos pendientes, alternativas secundarias, motivos de menor conveniencia de otras rutas, necesidad de validación humana y versión de reglas. Una puntuación no reemplaza la explicación.

#### Fase 6: comparación

Muestra las cuatro rutas con estado recomendable, condicionada o no evaluable/no elegible. Explica por qué una alternativa no aplica o no puede compararse. No califiques como económicamente superior una opción cuyo costo se desconoce.

### RF-07 — Resultado visual [P0]

Destaca recomendación principal, necesidad y presupuesto, modelo recomendado, costo y naturaleza del precio, razones específicas de la sesión, condiciones pendientes y comparación de cuatro alternativas. Incluye ficha, modificación de respuestas, reinicio y WhatsApp opcional. Evita explicaciones genéricas idénticas para todas las sesiones.

### RF-08 — WhatsApp [P0]

Genera mensaje preparado con identificador de sesión, necesidad, presupuesto, datos esenciales del equipo, recomendación, producto si aplica, precio de referencia o cotización pendiente y solicitud de asesoría. Configura número mediante variable de entorno; sin número verificado permite copiar el mensaje. WhatsApp es opcional y no bloquea el piloto. Registra preparación/apertura como evento, no como conversación confirmada, venta o cotización formal. No envíes mensajes automáticamente.

### RF-09 — Navegación autónoma [P0]

- Principal: inicio → motor → formulario → confirmación → recomendación.
- Alternativa: inicio → catálogo → ficha → selección o consulta.

No obligues a usar el motor para explorar productos. La selección directa es simulación/consulta, no compra. Mantén navegación coherente entre secciones.

## 7. Piloto académico

### RF-10 — Modo piloto [P0, CRÍTICO]

Configura nueve espacios de participación (códigos técnicos sugeridos):

| Universidad | Códigos |
|---|---|
| Sergio Arboleda | SA-01, SA-02, SA-03 |
| EAN | EAN-01, EAN-02, EAN-03 |
| Santo Tomás | USTA-01, USTA-02, USTA-03 |

Cada código admite un recorrido finalizado. Permite reanudar o reiniciar intentos incompletos de forma controlada, sin reemplazar accidentalmente los completados. Separa sesiones piloto, demostración y pruebas automatizadas. El reporte real usa exclusivamente recorridos efectuados por participantes; nunca fabriques evidencia. No solicites nombres, correos, teléfonos, documentos ni fotos. Explica brevemente el propósito académico y almacenamiento local de datos no identificables antes de comenzar.

### RF-11 — Persistencia local [P0, CRÍTICO]

Usa base de datos local persistente; `localStorage` o estado temporal no son suficientes. Adapta las siguientes entidades lógicas al repositorio:

| Entidad | Campos mínimos |
|---|---|
| ParticipantePiloto | id, codigo, universidad, estado, fecha_creacion |
| Sesion | UUID, participante_id, modalidad (piloto/demo/prueba), fecha_inicio, fecha_fin, estado (iniciada/en_progreso/completada/error), version_aplicacion |
| Respuestas | sesion_id, ruta_solicitada, presupuesto_cop, uso_principal, prioridad, urgencia, preferencia_condicion, modelo_actual, almacenamiento_actual, estado_equipo, bateria_declarada, problema_declarado, demás campos relevantes, version_esquema |
| Recomendacion | sesion_id, ruta_principal, producto_recomendado_id opcional, alternativas_evaluadas, razones, restricciones, precio_mostrado_cop opcional, tipo_precio, requiere_revision_humana, version_reglas, version_catalogo, fecha_generacion |
| EventoSesion | id, sesion_id, tipo_evento, etapa, fecha_hora, datos_minimos_permitidos |
| ResultadoPiloto | Vista o consulta derivada, sin duplicación innecesaria |

Eventos: inicio, selección de ruta, confirmación de información, generación, visualización de resultado, preparación/apertura WhatsApp, finalización y errores. Mantén consistencia transaccional al guardar y finalizar. Evita duplicados por doble clic, recarga o reenvío.

### RF-12 — Trazabilidad [P0]

Los registros deben sobrevivir al cierre del navegador y reinicio del servidor. Distingue ruta solicitada, entradas, recomendación, resultado visualizado y estado final. Conserva versiones de catálogo y reglas. No registres secretos ni datos innecesarios.

### RF-13 — Consulta y exportación de evidencia [P0]

Interfaz administrativa restringida o comando documentado que permita consultar sesiones, filtrar universidad, ver estado de códigos, examinar recomendaciones, detectar incompletos, verificar referencias/precios y exportar CSV o JSON.

Comprueba nueve registros finalizados, nueve códigos distintos, tres por universidad, ruta y entradas relevantes, recomendación y explicación, precio trazable o pendiente, resultado final y ausencia de errores críticos que impidan completar. Reporta registros íntegros sobre nueve. No declares éxito automáticamente.

## 8. Datos y catálogo

### RF-14 — Fuente única de datos comerciales [P0]

Separa información comercial de componentes visuales. No mantengas precios hardcodeados en frontend independientemente de la fuente. Usa catálogo persistente o importación controlada. Campos: ID, generación, modelo, variante, capacidad, condición, gama, precio COP, IVA incluido, garantía, estado técnico, batería, estado IMEI, disponibilidad ilustrativa/real, estado de validación, fuente y fecha de actualización.

Si existe Excel definitivo, implementa importación y documenta columnas; no modifiques originales. Si falta, prepara importación y usa datos de demostración inequívocamente marcados. No afirmes concordancia financiera con datos simulados.

### RF-15 — Coherencia económica [P0]

Evita precios inválidos/negativos, divergencias catálogo-motor, productos inexistentes, descuentos no sustentados, cotizaciones sin fuente, retomas inventadas e inventario ilustrativo presentado como comprado. El precio debe rastrearse a la referencia correspondiente. No implementes TIR, VPN, contabilidad ni proyecciones financieras dentro del MVP.

## 9. Requerimientos no funcionales

| ID | Requisito | Criterios |
|---|---|---|
| RNF-01 | Usabilidad | Responsive, navegación consistente, progreso, errores claros, estados de carga, confirmación final, retroceso sin pérdida, COP formateado, teclado, contraste, semántica e identidad visual existente. |
| RNF-02 | Rendimiento | Fluidez en computador convencional; evitar llamadas y cálculos innecesarios, dependencias pesadas; paginar solo si procede; medir sin inventar resultados. |
| RNF-03 | Seguridad | Validación frontend/backend, acceso administrativo protegido, mitigación SQL injection/XSS, secretos fuera de Git, localhost por defecto, CORS limitado, base de datos no pública. |
| RNF-04 | Privacidad | Minimización; código de sesión y universidad suficientes; no IMEI completo, claves Apple, nombres, teléfonos ni documentos; distinguir datos declarados y verificados. |
| RNF-05 | Integridad | Unicidad, claves foráneas, migraciones, transacciones, un recorrido finalizado por participante, recuperación tras recarga, base de pruebas separada. |
| RNF-06 | Mantenibilidad | Separar presentación, formularios, reglas, datos, persistencia, validación y reportes. Evitar duplicación de lógica crítica. Reglas modificables sin reescribir interfaz. |

## 10. Arquitectura de referencia

Adaptar al repositorio. Frontend: inicio, catálogo, ficha, motor, confirmación, resultado, modo piloto y consulta administrativa local. Backend: catálogo, sesiones, participantes, respuestas, motor, eventos, resultados y exportación. Base de datos: productos, participantes, sesiones, respuestas, recomendaciones y eventos. Servicios: validación, evaluación de candidatos, selección, explicaciones, WhatsApp e integridad. Si usas REST, documenta recursos y contratos tipados. No impongas módulos exactos si existe organización equivalente.

## 11. Inteligencia artificial

El motor determinista explicable es la única autoridad para ruta, producto, precio, estado y restricciones. Se admite una capa LLM local opcional y desacoplada, ejecutada con Ollama y `gemma3:270m`, para redactar una explicación después de la decisión. No requiere API key ni un servicio de pago. Debe estar desactivada por defecto, restringir el endpoint a loopback, usar salida estructurada y contexto mínimo, validar afirmaciones, registrar procedencia acotada y aplicar fallback determinista ante modelo ausente, error, timeout o salida insegura. Los modos `off`, `shadow` y `assist` no pueden cambiar los hechos calculados. No presentes las reglas como precisión demostrada de IA ni conviertas el runtime local en requisito del recorrido.

## 12. Pruebas automatizadas

### RF-16 — Unitarias [P0]

Cubre como mínimo:

1. Presupuesto compatible con usado.
2. Presupuesto insuficiente para opciones conocidas.
3. Preferencia por garantía y nuevo.
4. Falla declarada potencialmente reparable.
5. Reparación sin información suficiente.
6. Retoma con equipo identificado.
7. Retoma sin valoración verificable.
8. Usuario indeciso.
9. Batería o IMEI pendiente.
10. Varios candidatos elegibles.
11. Ningún candidato económicamente viable.
12. Entradas inválidas/incompletas.
13. Reproducibilidad.
14. Restricciones prevalecen sobre puntuación.

Usa fixtures aisladas, nunca evidencia académica ficticia.

### RF-17 — Integración [P0]

Verifica guardado de sesión y respuestas, consulta catálogo, recomendación, eventos, finalización, recuperación persistente, unicidad, exportación, consistencia de precio y recuperación ante fallas de base de datos.

### RF-18 — Interfaz [P0]

Verifica inicio, catálogo, motor, validación por pasos, retroceso sin pérdida, resumen, resultado, comparación, WhatsApp y pantalla móvil.

### RF-19 — Verificación integral del piloto [P0]

Crea procedimiento reproducible para nueve recorridos reales, distribución 3+3+3, y comando/acción `verificar_piloto` (nombre adaptable). Informa completados, pendientes, íntegros, errores, distribución y resultado global. Las pruebas automatizadas usan base aislada. Aprobación funcional real: 9/9 completados y cero errores críticos de integridad o coherencia. No declares piloto aprobado antes de que participen los estudiantes.

## 13. Funcionalidades excluidas

No implementar pagos, transacciones bancarias, facturación electrónica, carrito transaccional, reservas reales de inventario, entregas/logística real, integración de importación, validación real de IMEI con terceros, diagnóstico automatizado, aprobación automática de reparaciones, valoración definitiva de retoma, gestión completa de taller, ERP, CRM completo, automatización de Meta Ads, publicación de campañas, despliegue público, app móvil nativa, modelos predictivos entrenados, chatbot generativo obligatorio, nuevas encuestas, grabaciones ni operaciones comerciales reales. Los servicios futuros pueden explicarse visualmente si están identificados como no habilitados.

## 14. Documentación requerida

### RF-20 — README [P0]

Objetivo, stack, arquitectura, prerrequisitos, instalación, variables de entorno, migraciones, importación, arranque frontend/backend local, acceso al motor/piloto, consulta de registros, exportación, pruebas y limitaciones. Debe permitir ejecutar sin instrucciones orales.

### RF-21 — Reglas del motor [P0]

Documento técnico de entradas, normalización, candidatos, elegibilidad, ponderaciones/supuestos, selección, incertidumbre, explicabilidad, excepciones y versión de reglas.

### RF-22 — Matriz de trazabilidad [P0]

`ID | Requisito | Implementación | Prueba | Resultado | Estado`. Solo marca completado con implementación comprobable.

### RF-23 — Guía del piloto [P0]

Explica preparación local, disponibilidad de códigos, selección del participante, recorrido, guardado, comprobación de persistencia, repetición con demás participantes, reporte 9/9 y exportación. No crear encuestas externas.

## 15. Entregables

1. Frontend funcional.
2. Backend y motor funcionales.
3. Base de datos local y migraciones.
4. Catálogo con fuente identificada.
5. Cuatro rutas de orientación.
6. Resultados explicables y alternativas.
7. WhatsApp opcional.
8. Registro automático de sesiones/recomendaciones.
9. Modo piloto de nueve códigos y tres universidades.
10. Exportación y verificación de integridad.
11. Pruebas automatizadas.
12. README y reglas.
13. Matriz de trazabilidad.

Conserva código útil y no modifiques documentos académicos ni archivos financieros originales.

## 16. Orden de ejecución

1. **Diagnóstico:** inspección y matriz de brechas.
2. **Datos y arquitectura:** modelos, migraciones, contratos, fuentes y persistencia.
3. **Motor:** rutas, restricciones, comparación, selección, explicabilidad.
4. **Experiencia:** inicio, catálogo, fichas, formulario, resultados y WhatsApp.
5. **Piloto:** participantes, sesiones, auditoría, exportación y verificación 9/9.
6. **Calidad:** ejecutar pruebas, corregir errores y repetir comprobaciones.
7. **Cierre:** README, reglas, matriz y guía.

Continúa implementando; no te detengas únicamente tras el diagnóstico.

## 17. Definition of Done

- [ ] Arranque local sin errores críticos.
- [ ] Inicio y catálogo funcionales.
- [ ] Cuatro rutas accesibles.
- [ ] Formulario validado con conservación de respuestas.
- [ ] Comparación efectiva basada en reglas.
- [ ] Recomendaciones coherentes y comprensibles.
- [ ] Precios trazables o marcados pendientes.
- [ ] Reparación y retoma condicionadas a revisión humana.
- [ ] Mensaje WhatsApp correcto y opcional.
- [ ] Recorrido simulado completable.
- [ ] Persistencia local tras reinicio.
- [ ] Nueve participantes, tres por universidad, sin duplicados accidentales.
- [ ] Datos de pruebas separados del piloto.
- [ ] Exportación verificable e informe de integridad.
- [ ] Pruebas pertinentes satisfactorias.
- [ ] Funciones centrales sin dependencia de internet.
- [ ] Sin pagos ni operaciones reales.
- [ ] Documentación reproducible.

**Software preparado no equivale a piloto ejecutado.** La aceptación académica definitiva requiere los nueve recorridos reales de estudiantes, íntegros y verificables. No concluir demanda, rentabilidad ni aceptación estadística a partir del piloto.

## 18. Informe final de Codex

Después de implementar y comprobar, entrega:

- **A. Resumen:** funcionalidades terminadas.
- **B. Archivos:** principales archivos creados/modificados.
- **C. Arquitectura:** conexión frontend, motor, backend y persistencia.
- **D. Reglas:** criterios efectivos, restricciones y decisiones de diseño.
- **E. Base de datos y piloto:** almacenamiento, ejecución y verificación.
- **F. Pruebas:** comandos exactos, resultados, aprobadas y errores pendientes; no inventar ejecuciones.
- **G. Arranque:** comandos exactos de ejecución local.
- **H. Limitaciones:** dependencias, datos o funciones no verificadas.
- **I. Requisitos:** matriz de trazabilidad y estados comprobables.

## Instrucción final

El propósito no es desarrollar una tienda de comercio electrónico completa, sino demostrar el diferencial del emprendimiento: **un sistema que entiende las necesidades del estudiante, compara cuatro caminos para adquirir, reparar o renovar un iPhone, explica de forma transparente cuál alternativa conviene y deja evidencia persistente de la decisión.**

Prioriza funcionamiento real, trazabilidad, mantenibilidad y cumplimiento académico. Implementa el MVP en el repositorio y deja el sistema preparado para recibir los nueve recorridos reales.

### Dependencias y decisiones de diseño por confirmar

El Excel vigente ya fue localizado y verificado: 12 referencias, 30 unidades y precios con trazabilidad a sus filas fuente. Continúan pendientes la disponibilidad física, la inspección individual de usados, las tarifas comerciales de reparación, los avalúos comerciales de retoma y las condiciones definitivas de garantía. Los códigos del piloto, nombres de entidades, estructura de pruebas, jerarquía de categorías, supuestos académicos y ponderaciones son decisiones técnicas documentadas; deben validarse con los nueve recorridos reales y revisión humana.
