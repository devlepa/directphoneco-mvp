# Reglas del motor de recomendación

## Propósito y versión

El motor de DirectPhone CO compara de forma determinista cuatro rutas. Su salida es una orientación explicable para el piloto; no es un diagnóstico, una cotización ni una decisión comercial automática.

- Versión actual de reglas: `directphone-rules-v3.2.0`.
- Implementación: `src/features/advisor/advisor.service.ts`.
- Umbrales y pesos: `src/config/business-rules.ts`.
- Contratos: `src/domain/` y `src/features/advisor/advisor.schema.ts`.
- Catálogo: versión `catalog-v3-<SHA-256 del Excel>`.

Con las mismas entradas, versión de reglas y versión de catálogo, el resultado es reproducible.

## Entradas

### Perfil

| Campo | Valores o validación |
|---|---|
| `sessionId` | Cadena de al menos 8 caracteres. |
| `objective` | `BUY`, `REPAIR`, `TRADE_IN`, `UNSURE`. |
| `budgetCop` | Entero positivo, máximo 30.000.000 COP. |
| `primaryUse` | `BASIC`, `STUDY`, `WORK`, `CAMERA`, `GAMING`, `OTHER`. |
| `conditionPreference` | `NEW`, `USED`, `EITHER`. |
| `priority` | `PRICE`, `WARRANTY`, `PERFORMANCE`, `CAMERA`, `LONGEVITY`. |
| `urgency` | `TODAY`, `THIS_WEEK`, `THIS_MONTH`, `EXPLORING`. |
| `preferredProductId` | Referencia consultada previamente; preferencia suave opcional. |

### Equipo actual

Cuando existe, incluye modelo, capacidad conocida o desconocida, batería declarada opcional, estado de pantalla/cámaras/cuerpo, fallas declaradas, reparaciones anteriores cuando estén disponibles, funcionamiento y condición general. Para una intención inicial de reparación o retoma, el equipo actual es obligatorio.

El motor acepta desconocidos. Una declaración del usuario nunca se convierte en evidencia técnica verificada.

Cuando se conoce el modelo actual, el motor lo ubica en una jerarquía determinista de generación y categoría (`VALUE`, `MINI`, `STANDARD`, `PLUS`/`AIR`, `PRO`, `PRO_MAX`). Una compra solo es mejora si pertenece a una generación posterior o, dentro de la misma generación, a una categoría estrictamente superior. Por ejemplo, desde iPhone 15 son válidos iPhone 15 Pro, iPhone 15 Pro Max y generaciones posteriores; iPhone 15, iPhone 14 o una categoría inferior quedan excluidos. Si el nombre actual no se puede interpretar, las rutas de compra quedan `NOT_EVALUABLE` hasta confirmar el modelo.

## Normalización

1. Zod rechaza presupuestos no positivos, batería fuera de 0–100, enumeraciones desconocidas y campos condicionales ausentes.
2. La intención se traduce en una ruta solicitada exacta cuando es posible:
   - `REPAIR` → `REPAIR`;
   - `TRADE_IN` → `TRADE_IN`;
   - `BUY` + preferencia nueva → `BUY_NEW`;
   - `BUY` + preferencia usada → `BUY_USED`;
   - compra indistinta o `UNSURE` → sin ruta exacta.
3. La ruta solicitada orienta la puntuación, pero no obliga a que sea la ruta principal.

## Candidatos y estados

Siempre se evalúan estas cuatro rutas en un orden canónico estable:

1. `BUY_NEW` — comprar nuevo.
2. `BUY_USED` — comprar usado.
3. `REPAIR` — reparar equipo actual.
4. `TRADE_IN` — entregar equipo como parte de pago.

Cada comparación devuelve elegibilidad, puntuación, producto/modelo opcional, precio, tipo de precio, ventajas, desventajas, razones, restricciones, riesgos, datos pendientes y necesidad de revisión humana.

Después de evaluarlas, el motor genera `priorityOrder`: un orden de presentación del primero al cuarto basado en estado, restricciones, puntuación y desempate estable. La persistencia conserva ese orden y un `priorityRank` de 1 a 4 para que sea auditable; el LLM no puede modificarlo.

| Estado | Significado |
|---|---|
| `RECOMMENDED` | Evidencia suficiente, elegible y sin condiciones pendientes determinantes. |
| `CONDITIONAL` | Elegible como orientación, pero depende de inspección, disponibilidad u otra confirmación. |
| `NOT_EVALUABLE` | Falta información o una fuente aprobada; no se fabrica una conclusión. |
| `NOT_ELIGIBLE` | Una restricción obligatoria descarta la ruta. |

Tipos de precio: `CATALOG`, `ESTIMATE` y `PENDING`. Un precio pendiente siempre lleva valor `null`.

## Reglas obligatorias por ruta

### Compra usada

- Solo usa las 10 referencias usadas del Excel, con precio positivo validado y no marcadas como no disponibles.
- Si se informó un iPhone actual, excluye cualquier referencia que no cumpla la regla de mejora por generación/categoría.
- La preferencia de condición modifica el orden, pero no oculta esta ruta de la comparación de cuatro alternativas.
- Solo ordena y selecciona referencias cuyo precio cabe en el presupuesto; después usa puntuación, menor precio y SKU estable.
- El catálogo definitivo es ilustrativo: no demuestra unidad disponible, batería, IMEI, componentes ni garantía confirmada.
- Por lo anterior, las referencias actuales quedan `CONDITIONAL` y requieren revisión humana incluso si el precio cabe en el presupuesto.
- Si ninguna referencia cabe en el presupuesto, la ruta queda `NOT_ELIGIBLE`, muestra la opción comparable más económica y explica cuánto dinero adicional haría falta.

### Compra nueva

- Usa las 2 referencias nuevas y 10 unidades de comparación declaradas en el Excel, con precio positivo validado.
- Aplica la misma regla de mejora frente al equipo actual y el mismo control presupuestario que la compra usada.
- Las cantidades son ilustrativas y no prueban inventario ni entrega; por eso la ruta permanece `CONDITIONAL` hasta confirmar disponibilidad comercial.
- No se reutilizan precios de usados ni se inventan garantías o stock para completar esta ruta.

### Reparación

- Requiere equipo, al menos una falla declarada y una referencia académica para **cada** falla.
- La tabla configurable cubre batería, pantalla, cámaras y carga. No proviene del Excel comercial y no constituye cotización.
- Si falta una categoría, no suma una cifra parcial como costo total: queda `NOT_EVALUABLE`.
- Cuando todas las fallas tienen referencia, el costo es la suma de los supuestos académicos, se marca `ESTIMATE` y la ruta permanece `CONDITIONAL` a diagnóstico.
- Una única falla de batería en un equipo que aún funciona recibe una prioridad adicional para que conservarlo sea una alternativa visible; esto no elimina la opción de retoma o compra.
- Reparación siempre requiere revisión humana; no promete costo, resultado ni plazo.

### Retoma

- Requiere equipo actual y una referencia académica que coincida exactamente con modelo y capacidad.
- Puede descartar una referencia si funcionamiento o condición declarada no cumplen sus límites.
- Busca en el catálogo un reemplazo que cumpla la regla de mejora y calcula la diferencia estimada: `precio del reemplazo − valor académico de retoma`.
- Compara esa diferencia, no el precio total del reemplazo, contra el presupuesto; el resultado se marca `ESTIMATE`.
- Si la diferencia es negativa, la retoma queda `NOT_ELIGIBLE`: el piloto no entrega dinero ni genera saldos a favor cuando el equipo recibido vale más que el reemplazo.
- Si la diferencia supera el presupuesto, la retoma queda `NOT_ELIGIBLE` y explica tanto el aporte total requerido como el monto que excede el límite declarado.
- Una valoración sigue `CONDITIONAL` a propiedad, IMEI, funcionamiento e inspección física.
- Los valores no provienen del Excel comercial y no constituyen avalúo, bono ni oferta de retoma.

## Ponderaciones de diseño

Estos pesos son supuestos configurables, no parámetros estadísticamente validados:

| Factor | Puntos |
|---|---:|
| Coincidencia exacta con ruta solicitada | +45 |
| Intención de compra para una ruta de compra | +18 |
| Usuario indeciso | +6 |
| Coincidencia con condición preferida | +20 |
| Producto consultado previamente | +8 |
| Dentro del presupuesto | +30 |
| Fuera del presupuesto | −30 |
| Coincidencia con prioridad | +20 |
| Coincidencia con uso | +10 |
| Única falla declarada de batería reparable | +18 |
| Urgencia compatible | +8 |
| Disponibilidad pendiente ante urgencia | −8 |
| Garantía validada | +8 |
| Fuente validada | +6 |
| Evidencia desconocida | −8 |
| Revisión humana necesaria | −5 |

El puntaje ayuda a ordenar alternativas comparables. No reemplaza restricciones, evidencia ni explicación.

## Selección de la ruta principal

La selección aplica estos desempates, en orden:

1. Estado: `RECOMMENDED` > `CONDITIONAL` > `NOT_EVALUABLE` > `NOT_ELIGIBLE`.
2. Ausencia de una restricción presupuestaria.
3. Mayor puntuación.
4. Orden estable: nuevo, usado, reparación, retoma.

Dentro de una ruta de compra solo son seleccionables los productos que caben en el presupuesto. Las restricciones prevalecen sobre la puntuación: una ruta no elegible no se rescata por acumular puntos y una ruta con costo desconocido no se presenta como económicamente superior. Las cuatro alternativas se persisten en el orden resultante con posiciones consecutivas de prioridad.

Cuando ninguna ruta tiene evidencia suficiente, el motor conserva cuatro comparaciones y señala cuál conviene validar primero; no inventa una recomendación definitiva.

## Explicabilidad y persistencia

La salida incluye:

- ruta solicitada y ruta principal;
- explicación específica;
- factores de presupuesto, uso, prioridad, urgencia y preferencia;
- las cuatro comparaciones completas;
- restricciones, riesgos y datos pendientes;
- banderas de revisión humana;
- versión de reglas y catálogo.

La API adapta los estados y tipos de precio al contrato persistido, guarda la recomendación junto con las respuestas y registra el evento de generación. Si una respuesta cambia después, el repositorio invalida la recomendación anterior y obliga a recalcular. Finalizar una sesión exige respuestas completas, recomendación vigente de cuatro rutas y visualización del resultado.

### Explicación asistida por LLM

La capa LLM se ejecuta únicamente después de obtener la recomendación canónica. Recibe un contexto mínimo sin identificador de sesión ni código universitario, incluido el orden de prioridad ya calculado, y solo puede devolver una explicación corta mediante salida estructurada. Puede explicar por qué una ruta tiene prioridad, por qué otra exige un aporte adicional o por qué una retoma produciría un saldo a favor no permitido, pero no puede modificar rutas, orden, productos, precios, estados, restricciones, versiones ni datos pendientes. El runtime es Ollama local y el modelo predeterminado `gemma3:270m`; no se usa una API remota ni una clave de pago.

- `off`: no se llama al runtime local y se conserva el texto determinista;
- `shadow`: se consulta y valida el modelo local, pero no se muestra su texto;
- `assist`: se usa la explicación local solo si supera el esquema y las validaciones de seguridad.

El cliente solo admite `http://localhost` o direcciones loopback equivalentes, envía un esquema JSON estricto y usa temperatura cero. Una salida inválida, una afirmación no sustentada, un modelo ausente, un timeout o un error del runtime activa el fallback determinista. SQLite conserva `narrativeSource` y metadata acotada de proveedor local, modelo, versión del prompt, modo, estado, latencia y tokens; no guarda el prompt completo ni la respuesta cruda. Los registros históricos que indiquen otro proveedor se pueden leer, pero las ejecuciones nuevas emiten `ollama`.

## Incertidumbre y excepciones

- `eligible: null` significa evidencia insuficiente; no equivale a rechazo.
- Salud de batería ausente, IMEI pendiente, componentes pendientes, disponibilidad ilustrativa y garantía no confirmada se muestran como pendientes.
- Las cifras de reparación y retoma se muestran como estimaciones académicas y siempre exigen validación humana; nunca se mezclan con el precio comercial del Excel.
- Una retoma muestra como precio de ruta la diferencia estimada para el reemplazo seleccionado, no el valor aislado del equipo entregado.
- Una urgencia alta no convierte disponibilidad desconocida en disponibilidad confirmada.
- Una preferencia de producto solo añade peso; no omite restricciones.
- Si cambian las respuestas, la recomendación persistida se invalida y debe generarse de nuevo con las versiones vigentes.
- Un fallo de validación impide generar o persistir la recomendación y debe mostrarse como error corregible, no como alternativa comercial.

## Pruebas mínimas

La suite cubre el motor determinista y la capa LLM: presupuesto compatible e insuficiente, jerarquía de generación/categoría, caso iPhone 15, reparación y retoma visibles para una falla de batería, estimación de diferencia, usuario indeciso, evidencia pendiente, múltiples candidatos, entradas inválidas, reproducibilidad, prevalencia de restricciones, modos de IA, redacción de identificadores y fallback. Ejecutar:

```bash
npm test
```

Los fixtures son aislados y nunca cuentan como evidencia del piloto.
