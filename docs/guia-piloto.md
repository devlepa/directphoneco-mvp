# Guía operativa del piloto académico

## Objetivo

Realizar nueve recorridos presenciales, reales y seudónimos: tres estudiantes por universidad. El criterio técnico se cumple únicamente con **9/9 sesiones completadas e íntegras**, nueve códigos distintos, distribución 3+3+3 y sin errores críticos de integridad.

Una base recién creada debe mostrar **0/9**. Las pruebas, demostraciones y recorridos ficticios no sustituyen participantes.

## Códigos disponibles

| Universidad | Códigos |
|---|---|
| Universidad Sergio Arboleda | `SA-01`, `SA-02`, `SA-03` |
| Universidad EAN | `EAN-01`, `EAN-02`, `EAN-03` |
| Universidad Santo Tomás | `USTA-01`, `USTA-02`, `USTA-03` |

Cada código admite un único recorrido finalizado. No asocie el código con nombres, correos, teléfonos, documentos o fotografías en archivos paralelos.

## 1. Preparar el equipo local

1. Confirmar Node.js 24 y las dependencias.
2. Copiar la configuración y definir una clave administrativa local.
3. Verificar el catálogo sin modificar el Excel.
4. Crear o migrar la base.
5. Ejecutar las pruebas antes de recibir participantes.

El importador busca por defecto el libro original en:

```text
/home/devlepa/Escritorio/1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx
```

No abra ni guarde una copia sobre ese archivo durante la preparación. `catalog:check` debe confirmar **12 referencias y 30 unidades de comparación**: 10 referencias usadas/20 unidades y 2 referencias nuevas/10 unidades. Si se trabaja con una copia autorizada en otra ruta, indíquela solo al importador mediante `--input`.

```bash
npm install
test -f .env.local || cp .env.example .env.local
npm run catalog:check
npm run pilot:migrate
npm run typecheck
npm run lint
npm run test:catalog
npm run test:ai
npm run test:pilot
npm test
npm run build
```

Para importar explícitamente desde otra ubicación:

```bash
npm run catalog:import -- --input "/ruta/1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx"
```

Configuración mínima recomendada en `.env.local`:

```dotenv
NEXT_PUBLIC_WHATSAPP_NUMBER=
DIRECTPHONE_ADMIN_KEY=una-clave-local-no-compartida
DIRECTPHONE_DB_PATH=data/directphone-co.sqlite3
DIRECTPHONE_LLM_MODE=off
DIRECTPHONE_OLLAMA_URL=http://127.0.0.1:11434
DIRECTPHONE_LLM_MODEL=gemma3:270m
DIRECTPHONE_ASSISTANT_MODEL=qwen3:1.7b
DIRECTPHONE_LLM_TIMEOUT_MS=20000
```

No ubicar la base en una carpeta sincronizada públicamente. WhatsApp es opcional; dejar el número vacío no impide el recorrido. Mantenga el modo LLM en `off` hasta terminar las pruebas `demo/test`; así no necesita instalar ningún modelo.

Si se desea probar la explicación generativa, instale Ollama desde su [descarga oficial](https://ollama.com/download), confirme `ollama --version`, inicie `ollama serve` si el servicio no arrancó y ejecute:

```bash
ollama pull gemma3:270m
ollama pull qwen3:1.7b
ollama run gemma3:270m "Responde únicamente: listo"
npm run llm:check
```

`gemma3:270m` redacta la explicación breve del motor y `qwen3:1.7b` atiende el chat. Ambos se ejecutan en el mismo equipo, sin API key ni pago por llamada. La primera descarga necesita internet; la ejecución posterior usa exclusivamente la URL loopback configurada.

## 2. Comprobar el estado inicial

```bash
npm run pilot:verify
```

Antes del primer participante se espera:

- `totalCodes: 9`;
- `completed: 0`;
- `integral: 0`;
- distribución total 3+3+3;
- `verificationStatus: "pending_real_participation"`.

El comando abre la base en modo de solo lectura: no migra, no crea códigos y no corrige estados. Por eso se debe ejecutar `pilot:migrate` durante la preparación y `pilot:verify` para las verificaciones posteriores. El reporte ejecuta `PRAGMA integrity_check` y `PRAGMA foreign_key_check`, usa solo sesiones `pilot` y excluye `demo/test`. Un código pendiente no es un error de integridad y puede producir código de salida cero: siempre se debe leer el contenido del reporte.

## 3. Iniciar la aplicación

```bash
npm run dev
```

Abrir `http://localhost:3000/piloto`. Mantener el servidor y la base en el mismo computador durante la sesión.

## 4. Iniciar un participante

1. Entregar al estudiante únicamente uno de los códigos disponibles de su universidad.
2. En `/piloto`, seleccionar el código.
3. Leer el aviso: propósito académico, almacenamiento local y prohibición de ingresar datos personales.
4. Marcar el acuse para comenzar. El servidor guarda únicamente versión, hash y fecha del aviso; no nombre, firma, IP ni agente de usuario.
5. Crear la sesión y confirmar que aparece el identificador técnico.

Si el navegador se recarga o se cierra antes de finalizar, el mismo código puede reanudar su sesión incompleta. Use “reiniciar recorrido incompleto” solo de forma intencional: el intento anterior queda cerrado como error controlado y conserva trazabilidad. Un recorrido completado no se reemplaza.

Para ensayos del equipo investigador se debe usar la modalidad de demostración, nunca reservar un código real ni insertar sesiones directamente en SQLite.

## 5. Realizar el recorrido

El participante debe:

1. elegir su necesidad: compra, reparación, retoma o indecisión;
2. indicar presupuesto, uso, prioridad, urgencia y condición preferida;
3. declarar información de su iPhone actual cuando corresponda, admitiendo “desconocido”;
4. revisar el resumen y corregir respuestas si es necesario;
5. confirmar la información;
6. observar la recomendación y la comparación de las cuatro rutas;
7. decidir libremente si quiere confirmar una compra simulada cuando la ruta sea nueva o usada; el facilitador no debe sugerir ni presionar esta acción;
8. usar opcionalmente copiar/abrir WhatsApp cuando quiera asesoría, especialmente para reparación o retoma;
9. finalizar el recorrido.

No pedir IMEI completo, Apple ID, clave, nombre, documento, teléfono, correo, fotografía o cualquier dato que permita identificar al estudiante. El formulario rechaza patrones comunes de correo, URL, teléfono, documento o IMEI en el propósito libre, pero el operador también debe revisar que no se escriban nombres o direcciones. No completar respuestas por conveniencia ni dirigir al participante hacia un resultado específico.

Las advertencias “pendiente”, “condicionada”, “estimación académica” y “requiere revisión humana” son parte del resultado correcto. No deben ocultarse para que el recorrido parezca más completo. Los precios de compra provienen del Excel; las cifras de reparación y retoma son supuestos académicos configurables, no cotizaciones, avalúos ni ofertas.

La simulación es opcional. Omitirla no vuelve incompleto el recorrido y un piloto 9/9 puede terminar con cero simulaciones; ese resultado debe conservarse como evidencia válida de ausencia de confirmaciones de intención, no rellenarse ni inducirse.

## 6. Verificar después de cada recorrido

Desde otra terminal:

```bash
npm run pilot:verify
```

También puede abrir `http://localhost:3000/admin`, introducir `DIRECTPHONE_ADMIN_KEY` y revisar:

- estado del código;
- UUID y estado de sesión;
- ruta solicitada y ruta recomendada;
- precio de catálogo, estimación académica o cifra pendiente;
- versiones de reglas y catálogo;
- visualización del resultado;
- acuse versionado del aviso académico;
- estado de integridad de SQLite y claves foráneas;
- integridad y problemas detectados.
- confirmaciones de compra simulada en una sección comercial separada, sin contarlas como ventas ni como parte del criterio 9/9.
- gráficas descriptivas con el número de recorridos incluidos y descarga individual en PNG;
- exportación XLSX de resumen y registros, además de las salidas JSON y CSV.

No edite la base manualmente para corregir un recorrido. Si el reporte detecta un error, conserve el archivo, registre la causa técnica sin datos personales y corrija la aplicación antes de continuar.

## 7. Comprobar persistencia

Al menos una vez durante la preparación y al final del piloto:

1. detener `npm run dev` con `Ctrl+C`;
2. volver a iniciar `npm run dev`;
3. abrir `/admin` o ejecutar `npm run pilot:verify`;
4. confirmar que los códigos completados, respuestas, recomendación y eventos siguen presentes.

SQLite usa claves foráneas y WAL. Además del archivo principal pueden existir temporalmente archivos `-wal` y `-shm`; no copie la base mientras el servidor escribe en ella.

## 8. Repetir con los nueve códigos

Una secuencia sugerida, sin obligación de orden, es:

```text
SA-01, SA-02, SA-03
EAN-01, EAN-02, EAN-03
USTA-01, USTA-02, USTA-03
```

Después de cada bloque universitario, compruebe que la distribución del reporte coincide con los recorridos reales. No genere datos de relleno si falta una persona; el estado correcto sigue siendo pendiente.

### Corte parcial de Universidad Santo Tomás

El corte operativo en curso usa únicamente `USTA-01`, `USTA-02` y `USTA-03`. Después de los tres recorridos, `/admin` debe distinguir dos estados válidos y simultáneos:

- **Santo Tomás: 3/3**, si los tres estudiantes terminaron sus recorridos;
- **piloto global: 3/9**, todavía pendiente porque Sergio Arboleda y EAN no han sido aplicadas.

Las gráficas de rutas deben incluir solo registros completados e íntegros y declarar `n=3` como máximo para ese corte. Son resultados descriptivos de Santo Tomás y no permiten generalizar a una población ni comparar universidades. Los ceros de las otras universidades significan “sin aplicación”. No deben calcularse significancia, tasas de conversión ni promedios inferenciales a partir de esta muestra.

### Uso del LLM durante el piloto

Antes de iniciar los nueve recorridos, fije un único modo en `.env.local` y consérvelo durante toda la recolección. La opción más conservadora es `off`; para evaluar el modelo local sin cambiar el texto visible, arranque Ollama y use primero `shadow` en sesiones `demo` o `test`. Si se aprueba `assist`, documente el modelo y la versión del prompt exportados por cada recomendación y no cambie la configuración entre universidades.

Un servicio local apagado, un modelo ausente o una salida inválida no invalida un recorrido si el sistema conserva la recomendación determinista y registra el fallback. Nunca repita o sustituya una participación real solo para obtener una explicación generativa diferente.

## 9. Cierre y exportación

Cuando hayan participado las nueve personas:

```bash
npm run pilot:verify
npm run pilot:export -- --format json --output exports/piloto-final.json
npm run pilot:export -- --format csv --output exports/piloto-final.csv
```

El JSON es la evidencia técnica restringida: incluye resumen, respuestas, recomendaciones, eventos e intentos previos. El CSV está aplanado para análisis descriptivo y omite UUID, horas exactas, propósito libre y detalles del equipo que aumentan el riesgo de reidentificación. Ambos archivos se escriben con permisos locales `0600`; la carpeta `exports/` está excluida de Git.

Desde `/admin` también se puede descargar un XLSX con hojas separadas de resumen, registro de los nueve códigos, resultados completados e íntegros y trazabilidad, además de un PNG por gráfica. Los PNG se generan localmente en el navegador. Toda descarga queda fuera de la protección de la clave administrativa después de guardarse y debe tratarse como material académico de acceso restringido.

El criterio técnico esperado es:

- `completed: 9`;
- `integral: 9`;
- `pending: 0`;
- tres completados por cada universidad;
- `errorSessions: 0` o cualquier reinicio controlado plenamente explicado, sin afectar la integridad final;
- `databaseIntegrity.healthy: true` y cero violaciones de claves foráneas;
- `meetsTechnicalCriteria: true`;
- `verificationStatus: "meets_technical_criteria"`.

`meetsTechnicalCriteria` confirma estructura y consistencia técnica. La revisión docente y la aprobación académica siguen siendo decisiones humanas separadas.

Conserve las exportaciones y la base solo durante el tiempo académico necesario, en almacenamiento local protegido. No publique el JSON, CSV ni SQLite en Git, servicios de archivos o un sitio web.

## Recuperación y situaciones especiales

| Situación | Acción segura |
|---|---|
| El código tiene sesión incompleta | Determinar si corresponde a la misma persona real. Reanudarla; reiniciar únicamente si fue un ensayo o la persona abandonó y el operador lo confirma. |
| El código ya está completado | No reemplazarlo ni reutilizarlo. |
| El servidor se detuvo | Reiniciar y recuperar por UUID/código; no crear datos manualmente. |
| WhatsApp no está configurado | Copiar el mensaje o continuar sin usarlo. |
| Una ruta tiene precio pendiente | Conservar el estado; no ingresar una cifra improvisada. |
| Reparación o retoma muestra una estimación | Explicar que es un supuesto académico y que requiere diagnóstico o inspección; no presentarlo como cotización. |
| El reporte marca integridad | Detener nuevas sesiones, conservar evidencia técnica y corregir la causa. |
| Falta un participante | Reportar menos de 9/9; no simular el recorrido. |
| Se necesita probar la interfaz | Usar sesión `demo` o base temporal de pruebas. |

## Lista de cierre

- [ ] Catálogo definitivo verificado y SHA coincidente.
- [ ] Base local respaldada de forma segura con el servidor detenido.
- [ ] Nueve códigos distintos completados por personas reales.
- [ ] Distribución 3+3+3.
- [ ] Nueve sesiones íntegras con ruta, entradas, recomendación y resultado visto.
- [ ] Nueve acuses no nominales del aviso con versión, hash y fecha.
- [ ] Integridad SQLite aprobada y cero violaciones de claves foráneas.
- [ ] Versiones de reglas y catálogo presentes.
- [ ] Precios de catálogo, estimaciones académicas y cifras pendientes correctamente diferenciados.
- [ ] Exportaciones JSON y CSV generadas; XLSX descargado desde `/admin` si se requiere análisis tabular.
- [ ] PNG de las gráficas descriptivas descargados si se requieren como evidencia visual.
- [ ] Ningún dato personal o IMEI completo almacenado.
- [ ] El resultado técnico se reporta sin convertirlo automáticamente en aprobación académica.
