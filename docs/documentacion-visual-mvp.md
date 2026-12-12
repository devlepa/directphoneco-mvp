# Documentación visual y funcional del MVP DirectPhone CO

Esta guía sirve para explicar, demostrar y tomar capturas del MVP de DirectPhone CO. Describe qué hace cada página, qué responsabilidad tiene el motor de reglas, qué hace realmente el modelo local de Ollama, cómo funciona el catálogo y qué evidencia produce el piloto.

El documento está pensado para una presentación, informe académico, sustentación o entrega técnica. No reemplaza la documentación operativa detallada de [`guia-de-ejecucion-y-rutas.md`](guia-de-ejecucion-y-rutas.md) ni las reglas completas de [`reglas-motor.md`](reglas-motor.md).

## 1. Resumen del MVP

DirectPhone CO ayuda a una persona a comparar cuatro alternativas antes de cambiar de iPhone:

1. Comprar un equipo nuevo.
2. Comprar un equipo usado con revisión.
3. Reparar el equipo actual.
4. Entregar el equipo actual como parte de pago.

La propuesta principal es:

> **Más que un iPhone, una decisión inteligente.**

El MVP no es una tienda en línea. Permite registrar una intención de compra simulada para referencias nuevas o usadas, pero no incluye carrito transaccional, pagos, pedidos reales, reservas, diagnósticos remotos definitivos ni aprobación automática de retomas. Su resultado conserva restricciones, datos pendientes y necesidad de revisión humana.

### Qué demuestra

- Un catálogo trazable con precios finales e IVA incluido.
- Una comparación de cuatro rutas, incluso si alguna no se puede recomendar.
- Un motor determinista que ordena las rutas por prioridad.
- Una explicación opcional redactada por Ollama local.
- Un asistente flotante para preguntas sobre catálogo y rutas.
- Contacto mediante un enlace directo a WhatsApp.
- Persistencia local del piloto en SQLite.
- Un panel administrativo con avance, integridad y exportación.

### Qué no debe afirmarse

- Que el stock físico está confirmado.
- Que un usado está certificado o inspeccionado.
- Que una retoma está aprobada.
- Que una reparación ya tiene diagnóstico definitivo.
- Que el LLM decide qué producto comprar.
- Que el panel administrativo demuestra por sí solo éxito comercial o académico.

## 2. Preparación antes de tomar capturas

### 2.1. Ejecutar el proyecto

Desde la raíz del repositorio:

```bash
npm install
test -f .env.local || cp .env.example .env.local
npm run catalog:check
npm run pilot:migrate
npm run dev
```

Abrir:

```text
http://localhost:3000
```

En una instalación limpia se puede usar `npm ci` en lugar de `npm install`.

### 2.2. Activar Ollama para las capturas de IA

En una terminal independiente:

```bash
ollama serve
```

Descargar el modelo si todavía no está instalado:

```bash
ollama pull gemma3:270m
ollama pull qwen3:1.7b
```

Configuración esperada en `.env.local`:

```dotenv
DIRECTPHONE_LLM_MODE=assist
DIRECTPHONE_OLLAMA_URL=http://127.0.0.1:11434
DIRECTPHONE_LLM_MODEL=gemma3:270m
DIRECTPHONE_ASSISTANT_MODEL=qwen3:1.7b
DIRECTPHONE_LLM_TIMEOUT_MS=20000
```

Verificar el modelo:

```bash
npm run llm:check
```

Después de cambiar `.env.local`, reiniciar `npm run dev`.

### 2.3. Configurar WhatsApp y administración

Usar valores propios; no publicar la clave administrativa en capturas:

```dotenv
NEXT_PUBLIC_WHATSAPP_NUMBER=573000000000
DIRECTPHONE_ADMIN_KEY=una-clave-local-segura
```

El número puede configurarse con indicativo internacional. El proyecto también normaliza un celular colombiano local de diez dígitos agregando `57` al enlace de `wa.me`.

### 2.4. Tamaños recomendados

- Escritorio: `1440 × 900` o `1366 × 768`.
- Móvil: `390 × 844`.
- Zoom del navegador: `100 %`.
- Usar la misma sesión para que las capturas cuenten una historia continua.
- Ocultar `.env.local`, claves, rutas privadas y cualquier dato personal.

## 3. Mapa general de páginas

| Ruta | Función principal |
|---|---|
| `/` | Presentar la propuesta, las cuatro rutas y el alcance del MVP. |
| `/catalogo` | Buscar, filtrar y comparar referencias nuevas y usadas. |
| `/equipo/[sku]` | Mostrar precio, evidencia, stock de la referencia y datos pendientes. |
| `/guia` | Recoger el contexto de la persona en una sesión de demostración. |
| `/resultado?session=[uuid]` | Mostrar recomendación, prioridades, restricciones y contacto. |
| `/piloto` | Iniciar o reanudar uno de los nueve recorridos reales. |
| `/admin` | Consultar resultados, integridad y exportaciones protegidas. |

## 4. Arquitectura funcional

```text
Persona usuaria
  -> páginas de Next.js
  -> formulario o asistente flotante
  -> Route Handlers bajo /api
  -> validación con Zod
  -> motor determinista de reglas
  -> Ollama local opcional
  -> respuesta explicada
  -> SQLite local para sesiones del piloto

Excel comercial
  -> importador validado
  -> catálogo TypeScript generado
  -> catálogo visible + productos usados por el motor
```

Hay dos usos diferentes de Ollama:

1. Reescribir la explicación de una recomendación ya calculada.
2. Responder preguntas informativas desde el asistente flotante.

En ninguno de los dos casos el modelo puede reemplazar la decisión del motor.

## 5. Página principal

### Ruta

```text
http://localhost:3000/
```

### Qué hace

- Presenta la propuesta de valor.
- Da acceso a la guía y al catálogo.
- Resume que se comparan cuatro rutas.
- Explica el recorrido: entender, evaluar y explicar.
- Presenta compra nueva, compra usada, reparación y retoma.
- Muestra una vista previa del catálogo.
- Expone los principios de transparencia y revisión humana.
- Termina con información de contacto y condiciones generales.

### Secciones visibles

1. Header con `DirectPhone CO`, Catálogo, Modo piloto, Admin, Cómo funciona y Probar la guía.
2. Hero con el título **Más que un iPhone, una decisión inteligente**.
3. Métricas de rutas, referencias y minimización de datos.
4. Explicación del recorrido.
5. Comparación de los cuatro caminos.
6. Vista previa de productos.
7. Bloque de transparencia.
8. Footer con WhatsApp, ubicación e información útil.
9. Botones flotantes de asistente IA y WhatsApp.

### Capturas recomendadas

- Hero completo con título, botones, métricas e imagen.
- Sección **Primero entendemos. Después comparamos.**
- Cuadrícula **Cuatro caminos**.
- Sección **Transparencia desde el principio**.
- Vista móvil del header y hero.

### Texto sugerido para el informe

> La página principal comunica el alcance del MVP y evita presentar la solución como una tienda. Desde el inicio se aclara que el sistema compara cuatro rutas y que la recomendación conserva evidencia pendiente y revisión humana.

## 6. Catálogo

### Ruta

```text
http://localhost:3000/catalogo
```

### Qué hace

- Presenta las referencias comerciales disponibles para comparación.
- Muestra precios finales en pesos colombianos con IVA incluido.
- Permite buscar por modelo o SKU.
- Filtra por generación, capacidad, condición y gama.
- Ordena por generación o precio.
- Muestra imágenes ajustadas a cada tarjeta.
- Publica únicamente el stock asociado a cada referencia; no muestra un total agregado de unidades.

### Contenido de una tarjeta

- Condición nueva o usada.
- Imagen del modelo.
- SKU y nombre.
- Capacidad, categoría y gama.
- Precio final con IVA.
- `Stock: N` de esa referencia, sujeto a confirmación.
- Fuente comercial.
- Acceso a la ficha y al motor de comparación.

### Capturas recomendadas

- Hero del catálogo con referencias, rutas e IVA.
- Filtros y cuadrícula completa.
- Resultado filtrado por condición o capacidad.
- Una tarjeta completa con precio, stock individual, fuente y botones.
- Vista móvil con filtros apilados.

### Texto sugerido para el informe

> El catálogo funciona como fuente trazable de comparación. Los precios ya incluyen IVA y el stock se comunica únicamente por referencia, siempre sujeto a confirmación física y comercial.

## 7. Ficha de producto

### Ruta de ejemplo

```text
http://localhost:3000/equipo/DP-15-128
```

### Qué hace

- Presenta una referencia específica con imagen, condición y capacidad.
- Muestra el precio final con IVA incluido.
- Permite comparar el producto en la guía.
- Expone verificaciones pendientes según sea nuevo o usado.
- Muestra la fila y la fuente comercial del precio.
- Aclara que la imagen representa el modelo, no una unidad inspeccionada.
- Aclara que el stock pertenece únicamente a esa referencia.

### Evidencia pendiente

En usados pueden aparecer pendientes:

- batería;
- IMEI y propiedad;
- componentes;
- estado físico;
- disponibilidad real.

En nuevos pueden aparecer pendientes:

- entrega;
- garantía comercial;
- disponibilidad real.

### Capturas recomendadas

- Hero con imagen, precio y botones.
- Bloque **Estado de verificación**.
- Bloque **Trazabilidad comercial** reducido al criterio `Nuevo`, `Reacondicionado` o `Reacondicionado certificado`, sin enlace externo ni panel adicional de límites.
- Una ficha usada y una nueva para comparar los pendientes.

## 8. Guía de decisión

### Ruta

```text
http://localhost:3000/guia
```

### Qué hace

La guía crea una sesión de demostración y recoge solo la información necesaria para ejecutar el motor. No solicita nombre, correo, teléfono, documento, fotografías ni IMEI completo.

### Sus cuatro pasos

1. **Necesidad:** comprar, reparar, entregar como parte de pago o comparar alternativas.
2. **Contexto:** presupuesto, uso, prioridad, urgencia y condición preferida.
3. **Equipo actual:** modelo, capacidad, batería declarada, funcionamiento, condición y fallas.
4. **Confirmación:** resumen antes de evaluar las cuatro rutas.

El producto abierto desde el catálogo se conserva como preferencia suave. No obliga al motor a recomendarlo si incumple presupuesto, mejora, evidencia o reglas de negocio.

### Capturas recomendadas

- Paso uno con las opciones de necesidad.
- Paso dos con presupuesto y prioridad.
- Paso tres con equipo actual y fallas.
- Paso cuatro con el resumen y el botón para generar la recomendación.
- Un paso en móvil para demostrar diseño responsive.

### Texto sugerido para el informe

> La guía transforma la necesidad de la persona en una entrada estructurada. El formulario guarda el avance, minimiza datos y permite que el servidor vuelva a validar la información antes de ejecutar el motor.

## 9. Motor de recomendación

### Qué hace

El motor es determinista: con la misma entrada, reglas y catálogo produce el mismo resultado. Es la única capa que decide la ruta principal y el orden final.

### Entradas principales

- necesidad declarada;
- presupuesto máximo;
- uso principal;
- prioridad: precio, garantía, rendimiento, cámara o longevidad;
- urgencia;
- preferencia nuevo/usado;
- referencia seleccionada opcional;
- modelo y capacidad del equipo actual;
- funcionamiento, condición y fallas declaradas.

### Rutas que evalúa siempre

| Ruta | Evaluación principal |
|---|---|
| Comprar nuevo | Precio, presupuesto, preferencia y mejora frente al equipo actual. |
| Comprar usado | Precio y mejora, con batería, IMEI, componentes y estado pendientes. |
| Reparar | Fallas declaradas y referencias académicas de costo; exige diagnóstico. |
| Retoma | Modelo, capacidad, valoración académica, reemplazo superior y diferencia. |

### Estados posibles

| Estado | Significado |
|---|---|
| Recomendable | Hay evidencia suficiente para presentarla como mejor alternativa. |
| Condicionada | Puede convenir, pero necesita inspección, diagnóstico o confirmación. |
| No evaluable | Faltan datos y el sistema evita especular. |
| No elegible | Una regla verificable descarta la alternativa. |

### Cómo ordena las rutas

1. Compara el estado de cada alternativa.
2. Evita favorecer rutas con restricciones obligatorias de presupuesto.
3. Compara la puntuación calculada por las reglas.
4. Usa un orden estable para desempatar.
5. Guarda posiciones consecutivas del uno al cuatro.

### Regla especial de retoma

```text
diferencia = precio del reemplazo - valor académico de retoma
```

- Si la diferencia supera el presupuesto, la ruta explica cuánto dinero adicional falta.
- Si la diferencia es negativa, la operación produciría un saldo a favor. El MVP la marca como no elegible porque esta modalidad no devuelve dinero.
- Una retoma viable sigue dependiendo de propiedad, IMEI, funcionamiento, estado e inspección.

### Qué no hace el motor

- No diagnostica físicamente el dispositivo.
- No confirma inventario.
- No aprueba una retoma comercial.
- No procesa pagos ni reservas.

## 10. Resultado

### Ruta

```text
http://localhost:3000/resultado?session=[uuid]
```

### Qué hace

- Recupera la sesión calculada.
- Presenta la ruta principal y el producto cuando existe.
- Muestra necesidad, presupuesto y precio o estimación.
- Conserva restricciones, riesgos y datos pendientes.
- Muestra las cuatro rutas ordenadas por prioridad.
- Permite modificar respuestas mientras la sesión esté abierta.
- Prepara un mensaje que la persona puede copiar o abrir en WhatsApp.
- Permite finalizar el recorrido y bloquear cambios posteriores.

### Capturas recomendadas

- Tarjeta negra principal con ruta, producto, precio y estado.
- Etiqueta **Explicación asistida por IA local**, cuando aplique.
- Restricciones y datos pendientes.
- Las cuatro tarjetas con posiciones de prioridad.
- Una tarjeta con restricciones desplegadas.
- Bloque de asesoría y WhatsApp.
- Estado **Recorrido guardado y finalizado**.

### Texto sugerido para el informe

> El resultado no oculta alternativas descartadas. Presenta las cuatro rutas en orden de prioridad y explica por qué cada una es recomendable, condicionada, no evaluable o no elegible.

## 11. LLM local de Ollama

### 11.1. Explicación de la recomendación

El motor calcula primero:

- ruta principal;
- producto;
- precio;
- orden de prioridad;
- estados;
- restricciones;
- revisión humana.

Después, Ollama puede reescribir únicamente la explicación principal en una o dos frases naturales. Si el texto no supera el esquema y las validaciones, se descarta y se conserva la explicación determinista.

### 11.2. Asistente flotante

El botón **Asistente IA** aparece en la parte inferior derecha de todas las páginas.

El asistente puede responder sobre:

- diferencias entre nuevo y usado;
- funcionamiento de reparación y retoma;
- IVA y precios finales;
- stock por referencia y necesidad de confirmación;
- modelos, capacidades y precios existentes en el catálogo;
- acceso a la ficha de un producto.

La conversación vive únicamente en el estado del navegador y desaparece al recargar. No se persiste en SQLite.

El endpoint utilizado es:

```text
POST /api/assistant
```

Ollama recibe una pregunta sanitizada y una respuesta base autorizada. El modelo puede mejorar la redacción, pero no improvisar hechos. Los enlaces a productos se seleccionan determinísticamente desde IDs reales del catálogo.

### Controles del asistente

- Máximo de caracteres por pregunta.
- Historial limitado.
- Eliminación de correos, teléfonos y enlaces antes de Ollama.
- Conexión permitida únicamente a un origen local de Ollama.
- Salida JSON estructurada.
- Rechazo de cifras o modelos que no existan en la respuesta base.
- Rechazo de afirmaciones de stock, entrega, garantía, IMEI o diagnóstico confirmados.
- Rechazo de inventario agregado.
- Respaldo determinista cuando Ollama falla o responde con baja calidad.

### Modos

| Modo | Explicación del resultado | Asistente flotante |
|---|---|---|
| `off` | Texto determinista. | Respuestas informativas deterministas. |
| `shadow` | Ollama se evalúa sin mostrar su texto. | Respuestas informativas deterministas. |
| `assist` | Usa el texto válido de Ollama. | Usa Ollama y cae al respaldo si es necesario. |

### Qué no hace el LLM

- No ordena las cuatro rutas.
- No elige el SKU recomendado.
- No modifica precios.
- No confirma stock.
- No elimina restricciones.
- No sustituye inspección ni asesoría humana.

### Capturas recomendadas

- Botones flotantes cerrados.
- Panel del asistente abierto con la bienvenida y preguntas sugeridas.
- Pregunta: **¿Qué diferencia hay entre comprar nuevo y usado?**
- Respuesta con la etiqueta **Respuesta con IA local**.
- Pregunta por un producto concreto y enlace a su ficha.
- Terminal con `npm run llm:check`.

## 12. WhatsApp flotante

El botón verde aparece en la esquina inferior derecha y abre directamente un enlace `wa.me` en una pestaña nueva.

Características:

- usa el número configurado en `NEXT_PUBLIC_WHATSAPP_NUMBER`;
- normaliza números colombianos locales al formato internacional;
- prepara un mensaje inicial, pero nunca lo envía automáticamente;
- funciona como canal de contacto, no como confirmación de venta;
- permanece separado del botón del asistente para evitar solapamientos.

Capturar el botón flotante y, si es necesario, la URL de `wa.me`, evitando publicar un número que no esté autorizado para la presentación.

## 13. Piloto académico

### Ruta

```text
http://localhost:3000/piloto
```

### Qué hace

- Presenta nueve códigos técnicos distribuidos entre tres universidades.
- No solicita identidades personales.
- Registra la versión, el hash y la fecha del aviso académico.
- Permite iniciar o reanudar una sesión incompleta.
- Permite un reinicio controlado solo con confirmación.
- Impide reiniciar un código ya completado.
- Separa sesiones de demostración y pruebas de los recorridos reales.

### Estados

```text
Disponible -> En progreso -> Completado
```

### Capturas recomendadas

- Vista completa con aviso y códigos.
- Código seleccionado con aceptación del aviso.
- Estado en progreso.
- Estado completado después de finalizar el resultado.

No usar demostraciones o datos ficticios para simular un estado `9/9`.

## 14. Administración y resultados

### Ruta

```text
http://localhost:3000/admin
```

### Qué hace

- Exige la clave local `DIRECTPHONE_ADMIN_KEY`.
- No guarda la clave en el navegador ni la incluye en exportaciones.
- Muestra completados, registros íntegros, pendientes, errores y reinicios.
- Comprueba salud de SQLite y claves foráneas.
- Muestra distribución por universidad.
- Presenta trazabilidad por código.
- Permite exportar CSV y JSON.

### Qué significa integridad

Un registro íntegro contiene, en secuencia coherente:

- aviso académico registrado;
- sesión finalizada;
- respuestas completas;
- recomendación válida con cuatro rutas;
- resultado visualizado;
- eventos de selección, confirmación y finalización;
- versiones de reglas y catálogo.

**Íntegro** significa consistencia técnica del registro. No significa que el stock, la inspección o la recomendación comercial estén confirmados.

### Capturas recomendadas

- Formulario de acceso con el campo vacío.
- Tarjetas de métricas.
- Bloque de verificación técnica.
- Distribución por universidad.
- Tabla **Trazabilidad por código**.
- Botones **Exportar CSV** y **Exportar JSON**.

Nunca incluir la clave administrativa en una captura.

## 15. Recorridos completos para documentar

### Recorrido A: explorar y comparar un producto

```text
Inicio
  -> Catálogo
  -> Ficha del producto
  -> Comparar en el motor
  -> Completar guía
  -> Resultado
  -> WhatsApp o copiar mensaje
```

### Recorrido B: recomendación desde cero

```text
Inicio
  -> Probar la guía
  -> Cuatro pasos
  -> Motor determinista
  -> Explicación opcional de Ollama
  -> Cuatro rutas ordenadas
```

### Recorrido C: asistente informativo

```text
Abrir Asistente IA
  -> preguntar por nuevo y usado
  -> recibir respuesta local validada
  -> preguntar por un modelo
  -> abrir la ficha sugerida
```

### Recorrido D: piloto real

```text
Modo piloto
  -> código asignado
  -> aviso académico
  -> guía
  -> resultado
  -> finalizar recorrido
  -> panel administrativo
```

## 16. Guion recomendado de capturas

| N.º | Archivo sugerido | Pantalla | Evidencia principal |
|---:|---|---|---|
| 01 | `01-inicio-hero.png` | `/` | Propuesta, CTA y métricas. |
| 02 | `02-inicio-rutas.png` | `/` | Las cuatro alternativas. |
| 03 | `03-catalogo.png` | `/catalogo` | Filtros, precios e IVA. |
| 04 | `04-card-stock.png` | `/catalogo` | Stock únicamente por referencia. |
| 05 | `05-ficha-trazabilidad.png` | `/equipo/[sku]` | Criterio comercial resumido, precio y pendientes. |
| 06 | `06-asistente-abierto.png` | Cualquier página | Bienvenida, privacidad y sugerencias. |
| 07 | `07-asistente-ollama.png` | Cualquier página | Respuesta con IA local. |
| 08 | `08-whatsapp-flotante.png` | Cualquier página | Acceso directo a `wa.me`. |
| 09 | `09-guia-necesidad.png` | `/guia` | Primer paso del formulario. |
| 10 | `10-guia-confirmacion.png` | `/guia` | Resumen antes del motor. |
| 11 | `11-resultado-principal.png` | `/resultado` | Ruta, producto, precio y estado. |
| 12 | `12-prioridad-cuatro-rutas.png` | `/resultado` | Orden del uno al cuatro. |
| 13 | `13-restricciones.png` | `/resultado` | Límites y datos pendientes. |
| 14 | `14-piloto.png` | `/piloto` | Códigos y aviso académico. |
| 15 | `15-admin-acceso.png` | `/admin` | Control de acceso. |
| 16 | `16-admin-resultados.png` | `/admin` | Métricas e integridad. |
| 17 | `17-responsive-movil.png` | `/` o `/catalogo` | Adaptación móvil. |
| 18 | `18-llm-check.png` | Terminal | Ollama y modelo local disponibles. |

## 17. Caso continuo sugerido

Para que las capturas cuenten una historia coherente:

1. Abrir una referencia usada desde el catálogo.
2. Entrar a **Comparar en el motor**.
3. Declarar un presupuesto compatible con el caso que se quiere mostrar.
4. Registrar un iPhone actual y una falla conocida.
5. Seleccionar precio como prioridad.
6. Confirmar las respuestas.
7. Capturar la ruta principal y las cuatro prioridades.
8. Abrir restricciones de reparación y retoma.
9. Preguntar al asistente por la diferencia entre nuevo y usado.
10. Capturar WhatsApp y finalizar el recorrido solo si corresponde a una sesión real del piloto.

Para demostrar la regla de saldo a favor de la retoma, usar únicamente un caso respaldado por los datos configurados o por una prueba controlada. No editar resultados manualmente para producir la captura.

## 18. Validación técnica antes de la entrega

Ejecutar:

```bash
npm run catalog:check
npm run typecheck
npm run lint
npm test
npm run build
npm run pilot:verify
```

Con Ollama activo:

```bash
npm run llm:check
```

También se puede comprobar el asistente desde la interfaz preguntando:

```text
¿Qué diferencia hay entre comprar nuevo y usado?
```

Una respuesta correcta debe explicar que un usado requiere revisión y que la disponibilidad debe confirmarse. Nunca debe asegurar entrega, garantía, IMEI, batería o stock confirmado.

## 19. Archivos principales del proyecto

| Área | Archivo o directorio |
|---|---|
| Página principal y rutas web | `src/app/` |
| Componentes visuales | `src/components/` |
| Catálogo visible | `src/data/catalog.ts` |
| Catálogo generado | `src/data/definitive-catalog.generated.ts` |
| Reglas configurables | `src/config/business-rules.ts` |
| Motor | `src/features/advisor/advisor.service.ts` |
| LLM de recomendación | `src/server/ai/recommendation-enricher.ts` |
| Asistente de catálogo | `src/server/ai/catalog-assistant.ts` |
| API del asistente | `src/app/api/assistant/route.ts` |
| Widget del asistente | `src/components/assistant/floating-ai-assistant.tsx` |
| WhatsApp | `src/lib/whatsapp.ts` |
| Persistencia y reportes | `src/server/pilot/` |

## 20. Cierre para una presentación

> DirectPhone CO separa decisión, explicación y evidencia. El motor aplica reglas trazables; Ollama mejora la conversación sin alterar precios ni prioridades; el catálogo conserva el origen comercial; y el piloto registra recorridos técnicamente verificables sin recopilar identidades personales.
