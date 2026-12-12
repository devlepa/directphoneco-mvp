# Resultados de validación

Fecha del corte documental: 11 de diciembre de 2026.

Este documento separa la validación técnica del software de la evidencia académica. La verificación de solo lectura sobre la base local confirma **9/9** recorridos completados e íntegros, con distribución **3+3+3** entre las universidades. Esta comprobación no modificó ni reinició ningún registro.

## Comprobaciones ejecutadas

| Comprobación | Resultado real |
|---|---|
| `npm run catalog:check` | Aprobada para el libro vigente: 12 referencias, 30 unidades (20 usadas y 10 nuevas), distribución por gama 10+10+10 y SHA del XLSX válidos. |
| `npm run typecheck` | Aprobada sin errores TypeScript. |
| `npm run lint` | Aprobada sin errores ni advertencias. |
| `npm run test:catalog` | Aprobada: 10 pruebas; además del importador, comprueba que las 12 referencias tengan una imagen local existente; 0 fallos. |
| `npm run test:advisor` | Aprobada: 27 pruebas del motor, incluidas prioridad 1–4, jerarquía iPhone, límite presupuestario y bloqueo de saldos a favor en retoma; 0 fallos. |
| `npm run test:ai` | Aprobada: 35 pruebas de configuración, cliente Ollama simulado, URL loopback, contexto conversacional, saludos, catálogo, garantía, soporte, emergencia, reparación, retoma, compra simulada, protección de instrucciones internas, timeout, validación y fallback; 0 fallos. |
| `npm run test:lib` | Aprobada: 7 pruebas de normalización, enlace y mensajes contextuales de WhatsApp; 0 fallos. |
| `npm run test:pilot` | Aprobada: 28 pruebas de servidor y persistencia sobre bases aisladas, incluidas analítica de conversión, compra simulada, idempotencia, catálogo vigente, reporte y estructura OOXML del XLSX; 0 fallos. |
| `npm test` | Aprobada: 107 pruebas en total (10 catálogo + 27 motor + 35 IA local + 7 librería + 28 piloto); 0 fallos. |
| `npm run llm:check` | Aprobada contra Ollama real en `127.0.0.1`: `gemma3:270m` para la narrativa del motor y `qwen3:1.7b` para el asistente. Se validaron salida JSON estructurada, conteo de tokens y disponibilidad de ambos modelos. |
| `npm run build` | Aprobada con Next.js 16.4.6: 31 páginas/entradas generadas, incluidas las 12 rutas de ficha y las APIs de analítica, simulación y reporte comercial. |
| Smoke HTTP de producción | La ficha mostró el CTA; la primera simulación creó una fila, el reintento idempotente no la duplicó, un payload conflictivo devolvió `409`, el reporte sin clave devolvió `401` y con clave mostró la intención en SQLite temporal. La exportación XLSX también devolvió `401` sin clave y `200` con clave, MIME OOXML, `no-store` y un ZIP válido de cuatro hojas. |
| Simulación técnica de 9 recorridos | Aprobada mediante el motor y el repositorio sobre una base temporal: 9 completados, 9 íntegros, distribución 3+3+3, criterio técnico verdadero, SQLite íntegro y cero violaciones FK. No cuenta como evidencia académica. |
| Caso dirigido iPhone 16/batería | Aprobado: reparación estimada en 280.000 COP y retoma hacia iPhone 16 Pro Max con diferencia estimada de 749.000 COP; ambas opciones explicadas y condicionadas. |
| Exportación temporal | JSON restringido y CSV analítico generados con 9 registros. El XLSX protegido se validó con hojas `Resumen`, `Registros`, `Resultados` y `Trazabilidad`; la hoja de resultados incluye solo recorridos completados e íntegros. |
| Descarga PNG en navegador | Aprobada en Chrome: `/admin` cargó tres gráficas y descargó tres PNG válidos a resolución 2×, con fondo blanco, título, fecha, tamaño de muestra y nota descriptiva dentro de cada imagen. |
| Aislamiento entre sesiones | Aprobado en Chrome con una base temporal: después de completar o abandonar una sesión, volver a `/piloto` y abrir otro código reinicia la guía y el resultado con el nuevo identificador, sin heredar respuestas ni mensajes de la sesión anterior. |
| Asistente conversacional | Aprobado en API y Chrome de producción: el segundo saludo no repite el primero, conserva el producto en seguimientos, responde intenciones cubiertas, bloquea dobles envíos, permite iniciar una conversación nueva y descarta salidas repetitivas o que alteren hechos sensibles. |
| Explicación de recomendación | Aprobada en Chrome de producción con respuesta interceptada sin tocar la base: la explicación LLM aparece una sola vez dentro del recuadro de IA y la nota secundaria aclara que la recomendación procede del motor de reglas. |

La simulación automatizada usa SQLite temporal y no cuenta en el piloto. El smoke manual de IA creó únicamente una sesión `demo`, que el repositorio excluye del reporte académico. Los modos `shadow` y `assist` también se validan con clientes simulados para comprobar que nunca alteren ruta, producto, precio ni ranking.

## Estado del piloto real

```text
completados: 9/9
íntegros:    9/9
distribución: 3 Sergio Arboleda + 3 EAN + 3 Santo Tomás
estado:      meets_technical_criteria
base:        íntegra, 0 violaciones FK
```

La base real conserva los nueve códigos y sus registros. `npm run pilot:verify` confirmó 9 sesiones completadas, 9 sesiones íntegras, cero sesiones con errores no controlados y tres reinicios controlados que permanecen en la trazabilidad. La comprobación también confirmó integridad SQLite y cero violaciones de claves foráneas.

El resultado `meets_technical_criteria` describe únicamente la integridad y completitud registradas por el sistema. No sustituye la confirmación humana de participación ni una eventual aprobación académica, y el corte sigue siendo descriptivo y no generalizable.

La base SQLite, sus archivos auxiliares y las exportaciones permanecen locales y no forman parte de Git. El despliegue no borra ni altera estos registros.

El detalle de la prueba completa está en [Simulación técnica de nueve recorridos](simulacion-tecnica-9-recorridos.md).

Las pruebas automatizadas, sesiones `demo` y capturas no equivalen a participación. La aceptación académica debe evaluarse por separado a partir de la evidencia humana autorizada; la verificación técnica solo acredita el estado almacenado por la aplicación.

## Plantilla de observación humana

- **Fecha:**
- **Código técnico:**
- **¿Completó el recorrido?:**
- **Ruta solicitada:**
- **Ruta recomendada:**
- **Dudas observadas:**
- **Información faltante:**
- **Aprendizaje:**
- **Cambio propuesto:**

No registrar nombre, correo, teléfono, documento, fotografía ni IMEI completo.
