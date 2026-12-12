# Guía de ejecución y rutas funcionales de DirectPhone CO

Esta guía explica cómo preparar y ejecutar el MVP local, qué páginas y endpoints existen y cómo se conectan sus recorridos principales. Está dirigida a quien necesita levantar el proyecto, probarlo o entender el flujo desde el catálogo hasta la recomendación y el registro del piloto.

DirectPhone CO es una herramienta de orientación académica. Compara compra nueva, compra usada, reparación y retoma y permite registrar una **intención de compra simulada** para referencias nuevas o usadas. No implementa una compra comercial: no hay carrito transaccional, checkout de pago, pedidos o ventas reales, reserva de unidades ni descuento de inventario. Reparación y retoma cierran con una solicitud de asesoría humana por WhatsApp o mediante copia del mensaje.

## 1. Requisitos previos

- Node.js 24. El proyecto declara `>=24 <25` porque utiliza `node:sqlite`.
- npm y un navegador moderno.
- El archivo `1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx` en el directorio padre del repositorio.
- Ollama solo si se quiere probar la explicación local opcional en modo `shadow` o `assist`.

Desde la raíz del proyecto, comprobar las versiones:

```bash
node --version
npm --version
```

La ruta de catálogo esperada por los comandos normales es:

```text
directphoneco-mvp/
../1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx
```

`npm run dev` y `npm run build` ejecutan primero `catalog:check`. Si el XLSX falta, cambia de contenido o no corresponde con el módulo generado, el servidor o la compilación se detienen.

## 2. Instalación y primera ejecución

Para una instalación reproducible a partir de `package-lock.json`:

```bash
npm ci
test -f .env.local || cp .env.example .env.local
npm run catalog:check
npm run pilot:migrate
npm run dev
```

En Windows PowerShell, la copia del entorno equivalente es:

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Cuando Next.js indique que el servidor está listo, abrir:

```text
http://localhost:3000
```

`npm install` también funciona para desarrollo cotidiano, pero puede actualizar la resolución del archivo de bloqueo. Para un clon nuevo o una validación limpia se recomienda `npm ci`.

### Ejecución como compilación de producción local

```bash
npm run build
npm run start
```

`npm run start` necesita que `npm run build` haya terminado correctamente. El desarrollo usa el compilador predeterminado de Next.js y el build del proyecto fuerza Webpack.

## 3. Configuración del entorno

La plantilla `.env.example` contiene:

```dotenv
NEXT_PUBLIC_WHATSAPP_NUMBER=
DIRECTPHONE_ADMIN_KEY=cambia-esta-clave-local
DIRECTPHONE_DB_PATH=data/directphone-co.sqlite3
DIRECTPHONE_LLM_MODE=off
DIRECTPHONE_OLLAMA_URL=http://127.0.0.1:11434
DIRECTPHONE_LLM_MODEL=gemma3:270m
DIRECTPHONE_ASSISTANT_MODEL=qwen3:1.7b
DIRECTPHONE_LLM_TIMEOUT_MS=20000
```

| Variable | Uso | Obligatoria |
|---|---|---:|
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Número con indicativo y solo dígitos. Habilita el botón para abrir WhatsApp. | No |
| `DIRECTPHONE_ADMIN_KEY` | Protege el reporte y las exportaciones administrativas. | Sí para `/admin` |
| `DIRECTPHONE_DB_PATH` | Archivo SQLite. La ruta relativa se resuelve desde la raíz del proyecto. | No |
| `DIRECTPHONE_LLM_MODE` | `off`, `shadow` o `assist`. | No |
| `DIRECTPHONE_OLLAMA_URL` | Origen HTTP local de Ollama. Solo se acepta loopback. | Solo con LLM |
| `DIRECTPHONE_LLM_MODEL` | Modelo local solicitado a Ollama. | Solo con LLM |
| `DIRECTPHONE_ASSISTANT_MODEL` | Modelo local usado por el chat; reutiliza el anterior si se omite. | Solo con asistente LLM |
| `DIRECTPHONE_LLM_TIMEOUT_MS` | Tiempo máximo de generación de la explicación. | No |

Next.js carga `.env.local` al ejecutar la aplicación. Los comandos directos `pilot:migrate`, `pilot:verify` y `pilot:export` no cargan ese archivo por sí mismos. Con la ruta SQLite predeterminada no se necesita ninguna acción adicional; para una ruta personalizada hay que exportarla en la terminal o anteponerla al comando:

```bash
DIRECTPHONE_DB_PATH=/ruta/privada/piloto.sqlite3 npm run pilot:migrate
DIRECTPHONE_DB_PATH=/ruta/privada/piloto.sqlite3 npm run pilot:verify
```

No se deben versionar `.env.local`, bases SQLite ni exportaciones del piloto.

## 4. Arquitectura de ejecución

```text
Navegador
  -> páginas de Next.js App Router
  -> componentes interactivos
  -> Route Handlers bajo /api
  -> validación Zod
  -> motor determinista de recomendación
  -> explicación local opcional y asistente informativo con Ollama
  -> repositorio transaccional
  -> SQLite local

XLSX comercial
  -> scripts/import-definitive-catalog.mjs
  -> src/data/definitive-catalog.generated.ts
  -> catálogo visible y productos evaluados por el motor
```

Los archivos principales son:

| Área | Fuente principal |
|---|---|
| Comandos y dependencias | `package.json` |
| Páginas y APIs | `src/app/` |
| Catálogo visible | `src/data/catalog.ts` |
| Catálogo generado | `src/data/definitive-catalog.generated.ts` |
| Reglas y puntuaciones | `src/config/business-rules.ts` |
| Motor de recomendación | `src/features/advisor/advisor.service.ts` |
| Adaptación y persistencia del resultado | `src/server/advisor/recommendation.ts` |
| LLM local opcional | `src/server/ai/` |
| SQLite, migraciones y reportes | `src/server/pilot/` |

## 5. Rutas web

| Ruta | Función |
|---|---|
| `/` | Inicio, alcance del MVP y accesos a catálogo, guía y piloto. |
| `/catalogo` | Búsqueda, filtros y ordenamiento de las 12 referencias. |
| `/equipo/[sku]` | Ficha de una referencia, precio, fuente, evidencia pendiente y compra simulada. |
| `/guia` | Cuestionario de demostración y entrada al motor. |
| `/resultado?session=[uuid]` | Recomendación, cuatro alternativas, compra simulada o asesoría. |
| `/piloto` | Selección de uno de los nueve códigos, consentimiento y reanudación. |
| `/admin` | Reporte y exportación local protegidos por clave. |

Todas las páginas incluyen un asistente flotante para dudas informativas del catálogo y las cuatro rutas, además de un botón de contacto directo a `wa.me`. El chat no persiste conversaciones y remite a `/guia` cuando la pregunta requiere una recomendación personalizada.

Parámetros de navegación relevantes:

- `/guia?product=[sku]` registra el producto consultado como preferencia suave. No obliga al motor a recomendarlo.
- `/guia?session=[uuid]` reanuda las respuestas de una sesión existente.
- `/resultado?session=[uuid]` exige una sesión con respuestas y recomendación completas.
- Un SKU inexistente en `/equipo/[sku]` produce una respuesta de página no encontrada.

## 6. Recorrido 1 Catálogo y consulta de compra

Este recorrido permite consultar una referencia, registrar una intención de compra simulada o compararla con las demás rutas. La simulación mide intención: no es una transacción, un pedido ni una venta real.

```text
/
  -> /catalogo
  -> /equipo/[sku]
       -> confirmar compra simulada
       -> POST /api/purchases/simulated
     o -> /guia?product=[sku]
          -> /resultado?session=[uuid]
               -> simular compra nueva/usada
               o -> solicitar asesoría para reparación/retoma
```

### Paso 1 Explorar el catálogo

`/catalogo` carga los productos desde el módulo TypeScript generado. La búsqueda y los filtros se ejecutan en el navegador; no existe una API separada para consultar el catálogo.

Se puede filtrar por:

- modelo o SKU;
- generación;
- capacidad;
- condición nueva o usada;
- gama;
- precio o generación.

Las cantidades mostradas son unidades del modelo financiero, no stock confirmado.

### Paso 2 Abrir la ficha

`/equipo/[sku]` muestra condición, capacidad, precio final en COP, evidencia pendiente y un criterio comercial resumido como `Nuevo`, `Reacondicionado` o `Reacondicionado certificado`. En usados permanecen pendientes, entre otros, batería, IMEI y componentes. En nuevos también se debe confirmar entrega y garantía comercial. Desde la misma ficha se puede abrir el resumen de simulación y confirmar la intención sin proporcionar datos personales o de pago.

### Paso 3 Registrar una compra simulada desde la ficha

**Simular compra** abre un resumen con referencia, condición y precio. Al confirmar, el navegador llama `POST /api/purchases/simulated` con origen `PRODUCT_DETAIL` y una clave UUID de idempotencia. El servidor toma nombre, capacidad, condición, precio y versión directamente del catálogo vigente y los conserva como instantánea en `simulated_purchases`.

La confirmación devuelve un código de simulación y recuerda que no hubo cobro, reserva de inventario ni venta real. Repetir la misma solicitud con la misma clave no crea otro registro.

### Paso 4 Comparar el producto

El botón **Comparar en el motor** abre `/guia?product=[sku]`. Si todavía no existe una sesión, el navegador crea una sesión de modalidad `demo` mediante `POST /api/pilot/sessions` y conserva el SKU como `preferredProductId`.

El producto recibe una preferencia de puntuación, pero puede ser descartado si:

- supera el presupuesto;
- no representa una mejora frente al iPhone actual;
- no coincide con el contexto declarado;
- otra ruta tiene mejor estado o puntuación;
- faltan datos necesarios para evaluarlo de forma segura.

### Paso 5 Revisar el resultado

Después del cuestionario, `/resultado` muestra la ruta principal y las cuatro comparaciones ordenadas con prioridad visible del 1 al 4: compra nueva, compra usada, reparación y retoma.

- Una alternativa `BUY_NEW` o `BUY_USED` con un producto válido puede registrar una compra simulada. El origen diferencia si era la recomendación principal o una alternativa, y el registro queda vinculado a la sesión.
- `REPAIR` y `TRADE_IN` indican que requieren asesoría humana. Su acción prepara un mensaje específico de la ruta para copiarlo o abrirlo en WhatsApp cuando existe un número configurado.

**Resultado del recorrido:** una orientación y, según la ruta, una intención de compra simulada o una solicitud de asesoría. No se crea un pedido o venta real, no se cobra dinero y no se reserva una unidad.

## 7. Recorrido 2 Motor de recomendación

```text
/guia
  -> crear o recuperar sesión
  -> guardar avance y eventos
  -> validar respuestas con Zod
  -> evaluar las cuatro rutas con reglas deterministas
  -> enriquecer solo la explicación con Ollama, si está habilitado
  -> persistir respuestas, alternativas, decisión y versiones
  -> /resultado?session=[uuid]
```

### Paso 1 Crear o recuperar la sesión

Al abrir `/guia` sin `session`, la aplicación crea una sesión `demo`. Si la URL contiene un identificador, recupera el estado con `GET /api/sessions/[sessionId]` y calcula el paso desde el cual debe continuar.

### Paso 2 Completar el cuestionario

El formulario tiene cuatro etapas:

1. necesidad y propósito del equipo;
2. presupuesto, uso, prioridad, urgencia y condición preferida;
3. iPhone actual, capacidad, funcionamiento, condición, batería y fallas;
4. revisión y confirmación.

El avance se guarda automáticamente y también al cambiar de etapa. El propósito libre rechaza patrones comunes de correo, teléfono, URL, documento o IMEI.

### Paso 3 Generar las cuatro comparaciones

Al confirmar, el navegador llama `POST /api/sessions/[sessionId]/recommendation`. El servidor vuelve a validar el cuerpo, comprueba que el ID de sesión y las respuestas coincidan y ejecuta siempre estas rutas:

| Ruta interna | Evaluación |
|---|---|
| `BUY_NEW` | Productos nuevos aprobados, con precio válido y mejora estricta frente al equipo actual. |
| `BUY_USED` | Productos usados aprobados, con precio válido, mejora estricta y revisión técnica pendiente. |
| `REPAIR` | Equipo actual, fallas declaradas y una referencia académica para cada falla; exige diagnóstico. |
| `TRADE_IN` | Coincidencia de modelo y capacidad, estado admitido, valoración académica y reemplazo superior. |

Para compra nueva o usada, el orden principal de selección es:

1. referencias dentro del presupuesto;
2. mayor puntuación según intención, condición, prioridad, uso y urgencia;
3. menor precio;
4. identificador estable para desempatar.

La retoma calcula la diferencia estimada de esta forma:

```text
diferencia = precio del reemplazo - valor académico de retoma
```

- Si la diferencia es positiva y supera el presupuesto, la ruta queda `NOT_ELIGIBLE` y explica cuánto dinero adicional faltaría.
- Si la diferencia es negativa, la ruta también queda `NOT_ELIGIBLE`: el piloto no entrega dinero ni genera saldos a favor cuando la retoma vale más que el reemplazo.
- Solo una diferencia no negativa dentro del presupuesto puede continuar como ruta condicionada a inspección.

### Paso 4 Elegir la ruta principal

Cada comparación termina con uno de estos estados:

- `RECOMMENDED`: tiene evidencia suficiente y no depende de condiciones pendientes relevantes.
- `CONDITIONAL`: puede ser una buena ruta, pero requiere confirmación, inspección o diagnóstico.
- `NOT_EVALUABLE`: faltan datos para decidir sin especular.
- `NOT_ELIGIBLE`: la evidencia disponible descarta la ruta.

El motor prioriza el estado, evita rutas con restricciones obligatorias, compara la puntuación y usa un orden estable como desempate. Persiste `priorityRank` del 1 al 4; el LLM recibe ese orden para explicarlo, pero no puede modificarlo. La versión vigente de reglas se conserva junto con cada recomendación.

### Paso 5 Usar la explicación opcional con LLM

Ollama no participa en la decisión. El motor determina primero ruta, producto, precio, estado y restricciones. Después, la capa opcional puede redactar únicamente una explicación breve.

| Modo | Comportamiento |
|---|---|
| `off` | No llama a Ollama y muestra la explicación determinista. |
| `shadow` | Genera y valida texto local, pero sigue mostrando la explicación determinista. |
| `assist` | Muestra el texto local solo si supera el esquema y los controles de seguridad. |

Ante timeout, error, JSON inválido o contenido inseguro, la aplicación conserva la explicación determinista y el recorrido continúa.

El asistente flotante usa el mismo runtime local únicamente en modo `assist`. Ollama reescribe una respuesta base autorizada; los productos enlazados se seleccionan desde IDs reales del catálogo. En `off`, `shadow` o ante una respuesta de baja calidad, el asistente conserva una respuesta informativa determinista.

## 8. Recorrido 3 Piloto académico

```text
/piloto
  -> consultar códigos
  -> aceptar aviso local
  -> iniciar o reanudar sesión piloto
  -> /guia?session=[uuid]&mode=pilot
  -> /resultado?session=[uuid]
  -> finalizar recorrido
  -> código completado
```

1. `GET /api/pilot/participants` carga los nueve códigos y sus estados.
2. El participante selecciona el código asignado y acepta el aviso.
3. `POST /api/pilot/sessions` crea una sesión, reanuda la activa o ejecuta un reinicio controlado si se solicitó expresamente.
4. El cuestionario y el motor usan el mismo recorrido descrito en la sección anterior.
5. El resultado registra que fue visualizado.
6. **Finalizar recorrido** llama `POST /api/sessions/[sessionId]/finalize`, bloquea cambios y marca el código como completado.

Estados de un código:

```text
available -> in_progress -> completed
```

Un código completado no se puede reiniciar. Un intento incompleto se puede reanudar o reiniciar de forma controlada. Las sesiones `demo` y `test` no cuentan dentro del resultado de 9/9.

## 9. Recorrido 4 Administración y exportación

1. Configurar `DIRECTPHONE_ADMIN_KEY` y reiniciar el servidor.
2. Abrir `/admin`.
3. Ingresar la clave, que se conserva solo en el estado de la vista.
4. Consultar el avance, integridad, distribución por universidad y rutas solicitadas o recomendadas.
5. Descargar el XLSX con las hojas `Resumen`, `Registros`, `Resultados` y `Trazabilidad`, o CSV/JSON si se necesita evidencia técnica. La hoja `Resultados` excluye códigos pendientes y recorridos con problemas de integridad.
6. Descargar cada gráfica como PNG. La conversión se hace en el navegador, sin enviar los datos a servicios externos.

La página administrativa no entrega datos por sí sola. Sus endpoints exigen la cabecera `x-directphone-admin-key`.

Las gráficas analíticas usan únicamente recorridos completados e íntegros y muestran conteos con su tamaño de muestra. Para el corte previsto de tres estudiantes de la Universidad Santo Tomás son un resumen descriptivo no generalizable. La gráfica por universidad representa avance operativo: un cero en Sergio Arboleda o EAN significa **sin aplicación en ese corte**, no un desempeño negativo. Completar `USTA-01`, `USTA-02` y `USTA-03` produce un avance parcial de `3/9`; no cambia el criterio técnico global de 9/9 con distribución 3+3+3.

El XLSX, los PNG y las demás descargas quedan sin la protección de la clave una vez guardados. Deben conservarse localmente con acceso restringido y no publicarse.

También se puede operar desde la terminal:

```bash
npm run pilot:verify
npm run pilot:export -- --format json --output exports/piloto.json
npm run pilot:export -- --format csv --output exports/piloto.csv
```

## 10. Rutas API

| Método | Endpoint | Responsabilidad |
|---|---|---|
| `GET` | `/api/pilot/participants` | Lista códigos y estados del piloto. |
| `POST` | `/api/assistant` | Responde dudas informativas del catálogo y las rutas con Ollama local o respaldo determinista. |
| `POST` | `/api/purchases/simulated` | Registra idempotentemente una compra simulada desde la ficha o una recomendación. |
| `POST` | `/api/pilot/sessions` | Crea, reanuda o reinicia una sesión; también crea sesiones demo. |
| `GET` | `/api/sessions/[sessionId]` | Recupera sesión, respuestas y recomendación. |
| `PATCH` | `/api/sessions/[sessionId]/progress` | Guarda las respuestas del cuestionario con idempotencia. |
| `POST` | `/api/sessions/[sessionId]/events` | Registra selección, confirmación, visualización y acciones de WhatsApp. |
| `POST` | `/api/sessions/[sessionId]/recommendation` | Valida, ejecuta el motor, aplica la explicación opcional y persiste. |
| `POST` | `/api/sessions/[sessionId]/finalize` | Finaliza y bloquea una sesión. |
| `GET` | `/api/admin/pilot/report` | Devuelve el reporte técnico; requiere clave administrativa. |
| `GET` | `/api/admin/purchases/simulated` | Resume y lista las últimas 100 intenciones simuladas; requiere clave administrativa. |
| `GET` | `/api/admin/pilot/export?format=json\|csv\|xlsx` | Descarga la exportación solicitada; requiere clave administrativa. |

Las operaciones de escritura usan claves UUID de idempotencia para evitar duplicar cambios cuando se repite una solicitud.

## 11. Datos y persistencia

### Catálogo

El importador lee `Costos e IVA`, filas 4 a 15, y valida 12 referencias y 30 unidades de comparación. Para regenerar el módulo tipado después de un cambio válido en el libro:

```bash
npm run catalog:import
npm run catalog:check
```

Se puede indicar otra ruta solo para la importación o comprobación manual:

```bash
npm run catalog:import -- --input "/ruta/al/catalogo.xlsx"
npm run catalog:check -- --input "/ruta/al/catalogo.xlsx"
```

El comando normal `npm run dev` seguirá comprobando la ubicación predeterminada en el directorio padre.

### SQLite

La base predeterminada es `data/directphone-co.sqlite3`. Al abrirla en modo escritura, el proyecto crea el directorio, aplica migraciones idempotentes y activa claves foráneas, tiempo de espera y modo WAL.

Se persisten, entre otros:

- participante técnico y sesión;
- respuestas del cuestionario;
- ruta principal y cuatro alternativas;
- precio, restricciones y revisión humana;
- versiones de aplicación, reglas y catálogo;
- eventos e intentos controlados;
- compras simuladas con instantánea de producto, precio, catálogo, origen y sesión opcional;
- metadatos limitados del LLM cuando aplica.

Cambiar las respuestas de una sesión invalida su recomendación anterior; el motor debe ejecutarse de nuevo.

## 12. Pruebas y controles de calidad

Comprobación completa recomendada:

```bash
npm run catalog:check
npm run typecheck
npm run lint
npm test
npm run build
npm run pilot:verify
```

Pruebas por área:

```bash
npm run test:catalog
npm run test:advisor
npm run test:ai
npm run test:pilot
```

Con Ollama iniciado y el modelo descargado:

```bash
ollama pull gemma3:270m
ollama pull qwen3:1.7b
npm run llm:check
```

`llm:check` es una prueba externa opcional y no forma parte de `npm test`.

## 13. Problemas frecuentes

| Problema | Revisión |
|---|---|
| `npm run dev` no encuentra el XLSX | Confirmar el nombre exacto y su ubicación en el directorio padre. |
| El catálogo generado está desactualizado | Ejecutar `npm run catalog:import` y luego `npm run catalog:check`. |
| `node:sqlite` no está disponible | Usar Node.js 24, como exige `package.json`. |
| `/admin` rechaza la clave | Revisar `DIRECTPHONE_ADMIN_KEY` y reiniciar Next.js después de cambiar `.env.local`. |
| Los comandos `pilot:*` usan otra base | Exportar `DIRECTPHONE_DB_PATH` en la terminal; esos comandos no cargan `.env.local`. |
| `/resultado` dice que falta la sesión | Entrar desde `/guia` o proporcionar `?session=[uuid]` válido. |
| Ollama no responde | Verificar servicio, modelo, URL local y timeout. La recomendación determinista debe seguir disponible. |
| El asistente muestra “Respuesta informativa” | Ollama estaba desactivado o su salida no superó las validaciones; el respaldo determinista funcionó correctamente. |
| No aparece el botón de WhatsApp | Configurar un número válido o usar **Copiar mensaje**. |

## 14. Límites funcionales

- No existe carrito transaccional, checkout de pago ni pedido o venta real. La confirmación solo registra una intención simulada.
- No existe un endpoint de pagos ni una integración con pasarela; nunca se solicitan datos de pago.
- El catálogo no representa inventario físico confirmado.
- Una compra simulada no reserva ni descuenta unidades y no confirma disponibilidad o entrega.
- Seleccionar un producto no obliga al motor a mantenerlo.
- Reparación y retoma son estimaciones académicas sujetas a revisión humana.
- El LLM no puede cambiar la decisión del motor.
- El asistente IA no sustituye la guía ni toma decisiones personalizadas; tampoco persiste el chat.
- Finalizar un recorrido cierra una sesión académica; una simulación asociada tampoco confirma una compra comercial.

Para el detalle de las reglas y casos de decisión, consultar [`reglas-motor.md`](reglas-motor.md). Para la operación de los nueve participantes, consultar [`guia-piloto.md`](guia-piloto.md).
