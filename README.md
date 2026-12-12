# DirectPhone CO — MVP de renovación guiada

Aplicación web para validar un recorrido de renovación y un piloto académico con nueve estudiantes. Compara cuatro rutas —comprar nuevo, comprar usado, reparar y retoma— con reglas deterministas, precios de catálogo o estimaciones académicas claramente diferenciadas, y revisión humana cuando la evidencia no permite cerrar una recomendación. Una capa LLM local opcional puede personalizar la explicación y atender preguntas informativas del catálogo sin cambiar la decisión del motor.

El MVP **no es una tienda en operación**. Permite registrar una intención de compra simulada para una referencia nueva o usada, pero no procesa pagos, no crea un pedido o una venta real, no reserva ni descuenta inventario, no realiza diagnósticos y no promete retomas. La cantidad del catálogo es material de comparación, no disponibilidad física.

## Estado y fuentes de verdad

- Especificación funcional: `DIRECTPHONE_CO_MVP_SPEC.md`.
- Catálogo comercial original: `1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx` (no se modifica).
- Catálogo generado: `src/data/definitive-catalog.generated.ts` (no se edita a mano).
- Reglas del motor: `src/config/business-rules.ts` y `src/features/advisor/`.
- Datos del piloto: SQLite local, por defecto en `data/directphone-co.sqlite3`.

El catálogo definitivo contiene **12 referencias y 30 unidades de comparación del modelo financiero**: 10 referencias usadas/20 unidades y 2 referencias nuevas/10 unidades. La distribución es 10 unidades de gama baja, 10 de gama media y 10 de gama alta. Su SHA-256 esperado es:

```text
e0c2ab4168eff3400e03acaee49e5adaac78ab031a1b1b1c725eba4a17544f7f
```

Los precios ya incorporan el tratamiento de IVA declarado en el Excel; la interfaz no suma IVA. Las 30 unidades son una cantidad de comparación, no inventario físico confirmado. Batería, IMEI, componentes, color, disponibilidad y cualquier garantía comercial permanecen pendientes de confirmación por unidad.

El archivo legado `DirectPhoneCO_Catalogo_MVP_Definitivo.xlsx` no es la fuente vigente y el importador no lo utiliza.

## Stack y arquitectura

- Next.js 16 App Router, React 19, TypeScript y Tailwind CSS 4.
- Zod para validar formularios, API y contratos persistidos.
- `node:sqlite` para persistencia local, con claves foráneas, WAL, migraciones y transacciones.
- Motor determinista y auditable, independiente de la disponibilidad del LLM.
- Capa Ollama local opcional con un modelo pequeño, salida estructurada, validación y respaldo determinista para explicaciones y el asistente flotante.
- Importador XLSX reproducible basado en `fflate`.

```text
Navegador
  ├─ inicio, catálogo, ficha técnica y compra simulada
  ├─ guía, resultado comparativo y compra simulada recomendada
  ├─ asistente IA y acceso directo a WhatsApp
  └─ modo piloto y administración local
          │ API Route Handlers
          ├─ validación Zod + motor de reglas (decisión canónica)
          ├─ LLM opcional (solo interpretación y explicación)
          └─ repositorio transaccional
                    │
                SQLite local

Excel definitivo → importador validado → TypeScript generado → catálogo + motor
```

Las capas relevantes son:

```text
src/app/                 páginas y API local
src/components/          interfaz y flujos interactivos
src/domain/              contratos del negocio
src/features/advisor/    validación y motor de recomendación
src/data/                catálogo definitivo tipado
src/server/ai/           integración LLM opcional y validación de su salida
src/server/pilot/        SQLite, migraciones, repositorio y reportes
src/server/http/         validación HTTP y acceso administrativo
scripts/                 importación, migración, verificación y exportación
```

## Prerrequisitos

- Node.js 24 y npm. El proyecto usa el módulo integrado `node:sqlite`.
- Navegador moderno.
- Ejecución en el equipo local; el modo `off` no requiere Ollama, nube ni cuenta externa.
- [Ollama instalado localmente](https://ollama.com/download), con `gemma3:270m` para la narrativa del motor y `qwen3:1.7b` para el asistente conversacional cuando se habilita `assist`. No se necesita una API key.

Verificación rápida:

```bash
node --version
npm --version
```

## Instalación y primer arranque

Desde la raíz del repositorio:

```bash
npm install
test -f .env.local || cp .env.example .env.local
npm run catalog:check
npm run pilot:migrate
npm run dev
```

Abrir `http://localhost:3000`. Las migraciones también se aplican de forma idempotente cuando el repositorio abre la base, pero `pilot:migrate` permite comprobarlas antes del piloto.

Rutas principales:

| URL | Uso |
|---|---|
| `/` | Propuesta, límites y acceso a la guía |
| `/guia` | Cuestionario y recomendación |
| `/catalogo` | Doce referencias definitivas, filtros y precios |
| `/equipo/[sku]` | Ficha, procedencia, evidencia pendiente y simulación de compra |
| `/resultado?session=[uuid]` | Recomendación, alternativas de compra simulada y asesoría |
| `/piloto` | Selección de código, consentimiento y sesión |
| `/admin` | Reporte local, gráficas PNG y exportaciones XLSX/CSV/JSON protegidas |

## Variables de entorno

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

| Variable | Obligatoria | Propósito |
|---|---:|---|
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | No | Número con indicativo, solo dígitos. Si falta, se ofrece copiar el mensaje; WhatsApp no bloquea el piloto. |
| `DIRECTPHONE_ADMIN_KEY` | Para `/admin` | Clave local enviada en `x-directphone-admin-key`. No se persiste en el navegador. |
| `DIRECTPHONE_DB_PATH` | No | Ruta absoluta o relativa de SQLite; por defecto `data/directphone-co.sqlite3`. |
| `DIRECTPHONE_LLM_MODE` | No | `off`, `shadow` o `assist`; por defecto `off`. |
| `DIRECTPHONE_OLLAMA_URL` | Solo con LLM | Servidor local de Ollama; solo se admite una URL loopback. Por defecto `http://127.0.0.1:11434`. |
| `DIRECTPHONE_LLM_MODEL` | No | Modelo descargado en Ollama; por defecto `gemma3:270m`. |
| `DIRECTPHONE_ASSISTANT_MODEL` | No | Modelo local del chat; si falta, reutiliza `DIRECTPHONE_LLM_MODEL`. Se recomienda `qwen3:1.7b`. |
| `DIRECTPHONE_LLM_TIMEOUT_MS` | No | Tiempo máximo de la llamada; por defecto 20000 ms para tolerar el primer arranque local. |

No subir `.env.local`, claves ni bases del piloto a Git.

## Capa LLM local opcional

El LLM no elige la ruta, el SKU ni el precio. El servidor ejecuta primero el motor de reglas, construye un contexto mínimo con la necesidad declarada y los hechos ya calculados, y solicita únicamente una explicación personalizada con salida estructurada. La respuesta vuelve a validarse antes de guardarse; cualquier error, timeout o afirmación no permitida conserva la explicación determinista. La inferencia se realiza en `localhost` mediante Ollama: no existe consumo por llamada, cuenta externa ni API key.

La narrativa breve del motor conserva [`gemma3:270m`](https://ollama.com/library/gemma3). El chat usa [`qwen3:1.7b`](https://ollama.com/library/qwen3%3A1.7b), un modelo local multilingüe más capaz para conversaciones de varios turnos. Las respuestas comerciales o de seguridad —garantía, soporte, emergencias, stock, reparación y retoma— permanecen deterministas para que el modelo no pueda cambiar los hechos.

### Instalar y preparar el modelo local

Si Ollama aún no está instalado en el equipo, prepáralo antes de activar el LLM:

1. Instala Ollama desde la [descarga oficial](https://ollama.com/download), usando el instalador o las instrucciones manuales apropiadas para el sistema.
2. Confirma la instalación con `ollama --version`.
3. Inicia el servicio si no arrancó automáticamente:

   ```bash
   ollama serve
   ```

4. En otra terminal, descarga una sola vez los modelos locales:

   ```bash
   ollama pull gemma3:270m
   ollama pull qwen3:1.7b
   ```

5. Comprueba que responde localmente:

   ```bash
   ollama run gemma3:270m "Responde únicamente: listo"
   ollama run qwen3:1.7b --hidethinking "Responde únicamente: listo"
   npm run llm:check
   ```

La primera descarga requiere internet; después la aplicación llama a `http://127.0.0.1:11434` y no envía el formulario a un proveedor remoto. Ollama permite imponer un esquema JSON y temperatura cero, como se documenta en sus [salidas estructuradas](https://docs.ollama.com/capabilities/structured-outputs).

Modos disponibles:

| Modo | Comportamiento |
|---|---|
| `off` | No llama al runtime local. Es el modo predeterminado y funciona aunque Ollama no esté instalado. |
| `shadow` | Consulta y valida el modelo local, pero no muestra su explicación al participante. |
| `assist` | Muestra la explicación validada del modelo local y conserva sin cambios la decisión del motor. |

Después de descargar el modelo, prueba primero una sesión `demo` con:

```dotenv
DIRECTPHONE_OLLAMA_URL=http://127.0.0.1:11434
DIRECTPHONE_LLM_MODEL=gemma3:270m
DIRECTPHONE_ASSISTANT_MODEL=qwen3:1.7b
DIRECTPHONE_LLM_MODE=shadow
```

Cuando la explicación sea satisfactoria, cambia únicamente:

```dotenv
DIRECTPHONE_LLM_MODE=assist
```

Reinicia `npm run dev` después de cambiar variables. El contexto enviado al proceso local excluye identificador de sesión y código universitario, y redacta patrones comunes de correo, teléfono y URL que alguien pudiera escribir accidentalmente en el propósito libre. No se persisten el prompt completo ni la respuesta cruda. Si Ollama no responde o el modelo produce una salida inválida, la sesión continúa con la explicación determinista.

## Catálogo definitivo

Para regenerar el archivo tipado a partir del Excel original:

```bash
npm run catalog:import
npm run catalog:check
npm run test:catalog
```

Por defecto, el importador busca `../1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx` desde la raíz del repositorio. Valida la hoja `Costos e IVA`, las filas comerciales 4–15, precios, tratamiento de IVA, enlaces de fuente, 12 referencias, 30 unidades, distribución por condición 20 usadas + 10 nuevas y distribución por gama 10 + 10 + 10. Escribe de forma determinista `src/data/definitive-catalog.generated.ts` y conserva intacto el libro original. Si el libro está en otra ubicación, se puede indicar sin modificarlo:

```bash
npm run catalog:import -- --input "/ruta/1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx"
```

La cantidad declarada en el modelo financiero no es stock adquirido ni disponibilidad de entrega. Las imágenes bajo `public/products/` son referencias visuales del modelo, no evidencia de una unidad.

## Compra simulada y asesoría

Las referencias nuevas o usadas permiten abrir una confirmación y registrar una intención de compra simulada desde la ficha o desde una alternativa válida del resultado. La solicitud usa:

```text
POST /api/purchases/simulated
productId + source + sessionId opcional + visitorId anónimo opcional + idempotencyKey
```

El servidor valida el producto contra el catálogo vigente y guarda en `simulated_purchases` una instantánea de su nombre, capacidad, condición, precio y versión de catálogo. El origen distingue `PRODUCT_DETAIL`, `RECOMMENDATION_PRIMARY` y `RECOMMENDATION_ALTERNATIVE`; las dos fuentes de recomendación exigen una sesión válida. La idempotencia evita duplicar el registro cuando se repite la misma confirmación. El panel administrativo resume estos registros y muestra las últimas 100 intenciones sin mezclarlas con el criterio académico 9/9.

Reparación y retoma no crean compras simuladas. Como requieren diagnóstico, inspección o valoración humana, sus acciones preparan una solicitud de asesoría para copiar o abrir en WhatsApp.

En todos los casos, la simulación:

- no solicita datos personales ni de pago;
- no cobra dinero ni genera factura;
- no reserva ni descuenta inventario;
- no confirma disponibilidad, entrega, garantía, reparación o retoma;
- no constituye un pedido ni una venta real.

## Analítica de conversión

Un componente global registra vistas de rutas públicas y un identificador aleatorio
del navegador. No guarda nombre, correo, teléfono, texto libre ni dirección IP en
las tablas de métricas. El CTA **Simular compra** está disponible en la navegación
global y cada tarjeta del catálogo; la confirmación sigue requiriendo elegir un
producto y aceptar que no es una venta real.

El panel `/admin` muestra:

- navegadores únicos estimados, visitas y páginas vistas;
- visitantes únicos que abrieron un CTA de compra;
- visitantes únicos que confirmaron una simulación;
- tasa de interés = visitantes con apertura ÷ visitantes únicos;
- conversión = visitantes que confirmaron ÷ visitantes únicos;
- confirmación desde intención = visitantes que abrieron y confirmaron ÷ visitantes con apertura.

Estas cifras son direccionales: una misma persona puede contar de nuevo si cambia de
dispositivo o navegador, usa navegación privada o borra los datos del sitio. Los
registros anteriores a la migración analítica se conservan como simulaciones, pero
se reportan sin atribución y no inflan la conversión por visitante.

## Base de datos y piloto

Al abrir el repositorio, las migraciones crean la estructura y una siembra idempotente registra exactamente estos códigos técnicos:

| Universidad | Códigos |
|---|---|
| Universidad Sergio Arboleda | `SA-01`, `SA-02`, `SA-03` |
| Universidad EAN | `EAN-01`, `EAN-02`, `EAN-03` |
| Universidad Santo Tomás | `USTA-01`, `USTA-02`, `USTA-03` |

El sistema guarda participante técnico, sesión, respuestas, recomendación, eventos, intentos, compras simuladas y versiones de app/reglas/catálogo. El acuse del aviso se conserva como versión, hash y fecha del servidor, nunca como nombre o firma. No solicita nombre, correo, teléfono, documento, foto ni IMEI completo; el propósito libre rechaza patrones comunes de contacto o identificadores largos. Las sesiones `demo` y `test` quedan separadas de la evidencia del piloto, y una compra simulada nunca cuenta como venta real ni sustituye el criterio técnico 9/9.

Comandos operativos:

```bash
npm run pilot:migrate
npm run pilot:verify
npm run pilot:export -- --format json --output exports/piloto.json
npm run pilot:export -- --format csv --output exports/piloto.csv
```

La base nueva empieza en **0/9**. `pilot:verify` abre SQLite en modo de solo lectura, comprueba integridad interna y claves foráneas, y puede terminar sin error cuando aún hay participantes pendientes; se debe leer `verificationStatus`. Solo `meets_technical_criteria` con 9 completados, 9 íntegros, distribución 3+3+3, base saludable y cero errores no controlados satisface el criterio técnico. Eso no sustituye la aprobación académica ni autoriza inventar recorridos.

El JSON es la exportación técnica restringida e incluye respuestas, recomendaciones, eventos e intentos. El CSV es analítico: usa categorías y bandas, y omite UUID, horas exactas, texto libre y detalles innecesarios del equipo. Desde `/admin` también puede descargarse un libro XLSX con hojas `Resumen`, `Registros`, `Resultados` y `Trazabilidad`; `Resultados` contiene solo recorridos completados e íntegros y la aplicación no incluye la clave administrativa. Los archivos creados por el comando se protegen con permisos `0600` y `exports/` no se versiona.

Consulta el procedimiento completo en [Guía del piloto](docs/guia-piloto.md).

## Administración

1. Configurar `DIRECTPHONE_ADMIN_KEY` y reiniciar `npm run dev`.
2. Abrir `/admin`.
3. Introducir la clave; se conserva solo en memoria durante la vista.
4. Revisar conversión, intenciones, códigos, integridad, rutas y versiones.
5. Descargar el libro XLSX para análisis tabular, o JSON/CSV cuando se requiera evidencia técnica.
6. Descargar cada gráfica como PNG. La imagen se genera localmente en el navegador y no envía los datos a un servicio externo.

Las gráficas de resultados usan recorridos completados e íntegros, muestran cantidades y declaran el tamaño de muestra. Con un corte de tres estudiantes de la Universidad Santo Tomás deben leerse como resultados descriptivos no generalizables; el avance de las otras universidades indica que todavía no hubo aplicación, no un resultado negativo. El panel puede mostrar `3/9` aunque Santo Tomás haya completado `3/3`, porque el criterio técnico global continúa siendo nueve registros íntegros con distribución 3+3+3.

Los endpoints administrativos rechazan solicitudes sin la cabecera `x-directphone-admin-key`. La base no se expone directamente y la base académica local no debe copiarse al alojamiento público. Una vez descargados, XLSX, CSV, JSON y PNG quedan fuera de la protección de la aplicación y deben mantenerse en almacenamiento local con acceso restringido.

## Despliegue con dominio propio

La arquitectura actual requiere un servidor Node y almacenamiento persistente: no
debe publicarse como exportación estática ni sobre funciones con filesystem
efímero. Para el MVP se recomienda Railway con una sola réplica, un volumen montado
en `/app/data` y `DIRECTPHONE_DB_PATH=/app/data/directphone-co.sqlite3`. La base
académica local no se copia a producción y el LLM se mantiene en modo `off`.

El procedimiento, las variables, el DNS y las comprobaciones previas están en la
[guía de despliegue con dominio propio](docs/guia-despliegue-dominio.md).

## Calidad

```bash
npm run catalog:check
npm run typecheck
npm run lint
npm run test:catalog
npm run test:advisor
npm run test:ai
npm run test:pilot
npm test
npm run build
npm run pilot:verify
```

Con Ollama iniciado y el modelo descargado, `npm run llm:check` valida además el endpoint local, el modelo y una salida JSON estructurada. No forma parte de `npm test` porque la suite automatizada no debe depender de un runtime externo.

Las pruebas automatizadas usan datos aislados y no cuentan como participación académica. Antes de publicar se debe completar la lista de seguridad y persistencia de la guía de despliegue.

## Documentación

- [Documentación visual y funcional del MVP](docs/documentacion-visual-mvp.md)
- [Guía de ejecución y rutas funcionales](docs/guia-de-ejecucion-y-rutas.md)
- [Contexto maestro vigente](CONTEXTO_MAESTRO_MVP_DIRECTPHONE_CO.md)
- [Reglas del motor](docs/reglas-motor.md)
- [Matriz de trazabilidad](docs/matriz-trazabilidad.md)
- [Guía del piloto](docs/guia-piloto.md)
- [Guía de despliegue con dominio propio](docs/guia-despliegue-dominio.md)
- [Decisiones técnicas y de producto](docs/decisiones-de-producto.md)
- [Hipótesis y pendientes de validación](docs/hipotesis.md)
- [Resultados técnicos de validación](docs/resultados-validacion.md)
- [Simulación técnica de nueve recorridos](docs/simulacion-tecnica-9-recorridos.md)

## Límites conocidos

- El Excel es la fuente comercial de las 12 referencias de compra. Las tarifas de reparación y valores de retoma son **supuestos académicos configurables**: orientan la comparación, pero no son cotizaciones, avalúos ni ofertas.
- Las 30 unidades son comparadores del modelo financiero; no representan inventario físico confirmado.
- Si se declara un iPhone actual, una compra solo se compara cuando es de una generación posterior o de una categoría estrictamente superior dentro de la misma generación. Un modelo no reconocible deja la compra sin evaluar hasta confirmarlo.
- La declaración del usuario no es diagnóstico. Usados, reparación y retoma requieren revisión humana.
- Cualquier garantía comercial debe confirmarse, sin perjuicio de la garantía legal aplicable.
- WhatsApp prepara o abre un mensaje; no confirma conversación, cotización ni venta.
- El asistente flotante no persiste conversaciones ni reemplaza el motor; sus respuestas pasan por validación y respaldo determinista.
- La compra simulada es solo un registro de intención; no hay pagos, carrito transaccional, pedidos reales, facturación, logística, validación externa de IMEI, diagnóstico remoto concluyente, CRM ni publicación en producción.
- Los modos `shadow` y `assist` requieren que Ollama y el modelo descargado estén disponibles en el mismo equipo; no requieren API key ni conexión después de la descarga. Un fallo nunca impide obtener la recomendación determinista.
- El piloto solo se puede declarar técnicamente completo después de nueve recorridos reales e íntegros. El estado inicial 0/9 es correcto y no debe rellenarse con datos ficticios.
