# Matriz de trazabilidad del MVP

Esta matriz relaciona la especificación con artefactos comprobables. Los estados no convierten pruebas automatizadas en evidencia académica. “Preparado” significa que el mecanismo existe, pero depende de recorridos reales; “parcial” identifica una verificación aún pendiente.

## Requerimientos funcionales

| ID | Requisito | Implementación | Prueba | Resultado | Estado |
|---|---|---|---|---|---|
| RF-01 | Página principal | `src/app/page.tsx`, encabezado y pie global | Build, lint, HTTP 200 y captura local de 1440 px | Propuesta, CTA dominante, cuatro rutas y avisos visibles sin desbordes | Implementado y revisado localmente |
| RF-02 | Catálogo | `src/app/catalogo/page.tsx`, `src/components/catalog/catalog-browser.tsx`, catálogo definitivo | `scripts/import-definitive-catalog.test.mjs`, `catalog:check` | 12 referencias, filtros y precios desde el Excel; 30 unidades declaradas como comparación (20 usadas y 10 nuevas) | Implementado y probado en datos |
| RF-03 | Ficha técnica | `src/app/equipo/[sku]/page.tsx` | Build de los 12 SKU y captura local representativa | Separa verificado, pendiente y no disponible; no expone IMEI; permite confirmar una intención simulada | Implementado y revisado localmente |
| RF-04 | Inicio del motor | `src/features/advisor/advisor.schema.ts`, formulario de guía | Pruebas del motor y flujo de interfaz | Cuatro intenciones y distinción solicitada/recomendada en dominio | Implementado |
| RF-05 | Formulario guiado | `advisor-form.tsx`, esquema Zod y API de progreso | Pruebas de esquema, recuperación, limpieza de datos obsoletos y recorrido HTTP completo | Cuatro pasos, resumen editable, reanudación por fase, autoguardado idempotente y bloqueo de patrones comunes de PII | Implementado; prueba E2E automatizada de navegador no incluida |
| RF-06 | Motor determinista | `src/features/advisor/advisor.service.ts`, `business-rules.ts`, `iphone-model.ts` | `src/features/advisor/advisor.test.ts` | Cuatro candidatos, jerarquía de mejora, reparación/retoma visibles, restricciones, selección estable y explicación | Implementado y probado |
| RF-07 | Resultado visual | `result-view.tsx` y contrato persistido `Recommendation` | Recorrido HTTP y capturas locales de 1440 px y 390 px | Ruta principal, presupuesto, pendientes y cuatro alternativas visibles; compra nueva/usada ofrece simulación y reparación/retoma escalan a asesoría | Implementado y revisado localmente |
| RF-08 | WhatsApp opcional | `src/lib/whatsapp.ts`, fallback de copia y eventos | Build, composición contextual y pruebas de persistencia de eventos | Sin número ofrece copia; con número prepara apertura contextual para reparación o retoma; nunca envía automáticamente | Implementado; validar el número real antes de configurarlo |
| RF-09 | Navegación autónoma | `/`, `/guia`, `/catalogo`, `/equipo/[sku]`, navegación global | HTTP 200, build y revisión de enlaces principales | Catálogo y ficha no obligan a completar el motor | Implementado y revisado localmente |
| RF-10 | Modo piloto | `/piloto`, `pilot-launcher.tsx`, repositorio | Integración SQLite: crear, reanudar, reiniciar y proteger completados | 9 códigos sembrados, acuse no nominal versionado, modalidades separadas, reanudación al resultado y reinicio controlado | Implementado y probado en base aislada |
| RF-11 | Persistencia local | `src/server/pilot/database.ts`, `migrations.ts`, `repository.ts` | `repository.integration.test.ts` | SQLite, WAL, FK, seis migraciones, transacciones e idempotencia; 21 escenarios de repositorio aprobados | Implementado y probado |
| RF-12 | Trazabilidad | Tablas `sessions`, `responses`, `recommendations`, `session_events`, `simulated_purchases` y claves de idempotencia | Integración y reporte de integridad | Guarda ruta, alternativas, eventos, versiones y una instantánea comercial de cada intención simulada sin PII | Implementado y probado |
| RF-13 | Consulta/exportación | `/admin`, APIs administrativas, `pilot-verify.ts`, `pilot-export.ts` | Integración de reporte/exportación y acceso con/sin clave | Reporte académico separado de métricas y últimas 100 simulaciones; JSON/CSV técnico del piloto restringido | Implementado y probado en repositorio |
| RF-14 | Fuente comercial única | XLSX original, importador y archivo generado | 8 pruebas focales del importador y `catalog:check` | SHA, filas 4–15 de `Costos e IVA`, 12 referencias, 30 unidades, 20+10 por condición y 10+10+10 por gama validados | Implementado y probado |
| RF-15 | Coherencia económica | Importador, tipos de precio, motor y repositorio | Pruebas de catálogo, motor e integración | Rechaza precios inválidos; separa precios comerciales de estimaciones académicas de reparación/retoma; calcula la diferencia de retoma frente a un reemplazo superior | Implementado y probado |
| RF-16 | Pruebas unitarias | `src/features/advisor/advisor.test.ts` | `npm run test:advisor` | 27 casos aprobados para restricciones, jerarquía iPhone 15, batería en iPhone 16, presupuesto, reproducibilidad y entradas inválidas | Implementado y probado |
| RF-17 | Pruebas de integración | Adaptador servidor y `src/server/pilot/repository.integration.test.ts` | `npm run test:pilot` | 26 pruebas aprobadas: LLM/fallback, persistencia, privacidad, idempotencia, compra simulada, catálogo vigente, reporte, exportación y recorrido aislado 9/9 | Implementado y probado |
| RF-18 | Pruebas de interfaz | Rutas y componentes UI | Chrome headless local: inicio, catálogo móvil, ficha, guía, resultado escritorio/móvil y piloto | Las vistas representativas cargan y responden; no existe una suite E2E automatizada de clics | Parcial: revisión manual aprobada, automatización pendiente |
| RF-19 | Verificación integral | `pilot-verify.ts`, reporte administrativo, guía operativa | `npm run pilot:verify` de solo lectura sobre base real | Esquema 6, nueve códigos disponibles, base íntegra, cero violaciones FK y 0/9 después del reinicio controlado | Preparado; pendiente de 9 recorridos reales |
| RF-20 | README | `README.md` | Seguir instalación en entorno limpio | Instalación, variables, migración, importación, operación, pruebas y límites documentados | Implementado |
| RF-21 | Reglas del motor | `docs/reglas-motor.md` | Contraste con servicio, esquema y configuración | Entradas, pesos, restricciones, selección e incertidumbre documentados | Implementado |
| RF-22 | Matriz de trazabilidad | Este documento | Revisión contra RF-01–RF-24 y RNF | Estado conservador, sin marcar piloto real como cumplido | Implementado |
| RF-23 | Guía del piloto | `docs/guia-piloto.md` | Ensayo con modalidad demo y comandos | Preparación, recorrido, persistencia, 9/9 y exportación documentados | Implementado |
| RF-24 | Compra simulada | Modal reutilizable, `POST /api/purchases/simulated`, migración 6 y reporte administrativo | Integración SQLite, HTTP de producción, idempotencia, conflicto y autorización | Ficha y opciones válidas registran intención sin pago ni reserva; catálogo obsoleto o precio no vigente se rechazan | Implementado y probado |

## Requerimientos no funcionales

| ID | Requisito | Implementación | Prueba | Resultado | Estado |
|---|---|---|---|---|---|
| RNF-01 | Usabilidad | Diseño responsive, pasos, resumen, formato COP y navegación | Revisión visual local a 1440 px y 390 px | Sin desbordes observados en las vistas revisadas; falta auditoría formal de accesibilidad con lector de pantalla | Parcial |
| RNF-02 | Rendimiento | Catálogo pequeño, cálculo determinista y modelo local `gemma3:270m` opcional con timeout/fallback | Build, pruebas de modos y recorrido local | El recorrido no depende del LLM; `shadow` y `assist` agregan una inferencia local sobre un modelo de aproximadamente 292 MB | Implementado |
| RNF-03 | Seguridad | Zod cliente/servidor, recomendaciones solo servidor, consultas preparadas, clave admin, límite de cuerpo, `server-only`, URL Ollama restringida a loopback y salida estructurada | Integración, pruebas adversariales y solicitudes admin con/sin clave | El endpoint público no acepta recomendaciones, la capa LLM no admite host remoto, las claves idempotentes detectan conflictos y los secretos permanecen en servidor | Implementado |
| RNF-04 | Privacidad | Esquemas mínimos, rechazo de patrones de contacto, lista cerrada de eventos, CSV minimizado y contexto LLM reducido | Revisión de tablas/exportación y pruebas de PII | No solicita identificadores; rechaza correo, URL y números largos en texto libre; JSON se clasifica como seudónimo restringido y CSV omite campos de mayor riesgo | Implementado con control operativo sobre nombres/direcciones no detectables automáticamente |
| RNF-05 | Integridad | Unicidad parcial, FK, transacciones, WAL, idempotencia, eventos ordenados y verificación read-only | Integración SQLite y recorrido HTTP con reinicio | Un completado por código, un activo, 9/9 aislado, persistencia tras reinicio, `integrity_check` aprobado y cero violaciones FK | Implementado y probado |
| RNF-06 | Mantenibilidad | Capas separadas para UI, dominio, reglas, catálogo, HTTP y repositorio | TypeScript, lint y pruebas | Versionado explícito de catálogo/reglas; lógica crítica fuera de componentes | Implementado |

## Evidencia del piloto

El repositorio entrega el mecanismo, no los participantes. Antes de realizar recorridos reales, el resultado esperado es:

```text
completados: 0/9
íntegros:    0/9
estado:      pending_real_participation
```

La aprobación técnica solo puede actualizarse a 9/9 después de ejecutar `npm run pilot:verify` contra la base real y confirmar distribución 3+3+3. No se deben cargar fixtures, sesiones `test` o demostraciones para cambiar este estado.

## Comprobación de cierre

Ejecutar y registrar el resultado real de estos comandos antes de usar el MVP con estudiantes:

```bash
npm run catalog:check
npm run typecheck
npm run lint
npm run test:catalog
npm run test:ai
npm run test:pilot
npm test
npm run build
npm run pilot:verify
```

Si una comprobación falla, la fila afectada vuelve a estado parcial hasta resolver la causa y repetirla.
