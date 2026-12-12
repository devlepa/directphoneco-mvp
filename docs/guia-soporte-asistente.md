# Guía de soporte y conocimiento del asistente

Esta guía define la información que el asistente de DirectPhone CO puede explicar sobre catálogo, rutas, garantías y soporte técnico. También separa los hechos vigentes de los datos creados únicamente para demostrar el MVP.

## 1. Estado de esta guía

La fuente estructurada se encuentra en:

```text
src/data/support-knowledge.ts
```

Su estado es `DEMO_DRAFT`.

Esto significa que:

- las reglas de catálogo y de las cuatro rutas describen el comportamiento real del MVP;
- las garantías permanecen sin confirmar y no constituyen una política comercial;
- el técnico llamado Juan y su dirección son datos ficticios para una demostración;
- ningún dato de demostración se puede publicar como si fuera una sede, persona, horario u obligación comercial real.

## 2. Bienvenida y alcance

El asistente puede iniciar con:

> ¡Hola! Soy el asistente virtual de DirectPhone CO. Puedo ayudarte a revisar el catálogo, precios con IVA, diferencias entre nuevo y usado, reparación, retoma, garantías pendientes y el proceso de soporte técnico.

Después debe preguntar qué modelo, capacidad, presupuesto o ruta quiere revisar la persona.

Puede ayudar con:

- modelos que existen en el catálogo;
- capacidades, condición, gama y precio final con IVA;
- diferencias entre compra nueva y usada;
- funcionamiento general de reparación y retoma;
- datos pendientes de una referencia;
- proceso propuesto de soporte técnico;
- preparación de contacto por WhatsApp.

No puede:

- elegir una ruta personalizada fuera del motor;
- confirmar stock, entrega, garantía, inspección, IMEI o diagnóstico;
- recibir pagos, reservar equipos o agendar citas automáticamente;
- pedir nombre, documento, teléfono, correo, Apple ID, fotografías o IMEI completo;
- ofrecer asesoría jurídica.

## 3. Guía de las cuatro rutas

### Comprar nuevo

Compara referencias declaradas como nuevas con precio final e IVA incluido. La condición nueva no confirma por sí sola disponibilidad, fecha de entrega ni una garantía comercial específica.

### Comprar usado con revisión

Compara referencias usadas con precio final e IVA incluido. Cada unidad requiere revisar:

- batería;
- IMEI y propiedad;
- componentes;
- funcionamiento;
- estado físico;
- disponibilidad.

Aparecer en el catálogo no equivale a certificación.

### Reparar

Usa referencias académicas de costo únicamente cuando la falla declarada tiene una tarifa disponible. Antes de intervenir el equipo se necesitan diagnóstico, cotización y aprobación.

### Retoma

Usa una valoración académica que debe coincidir con modelo y capacidad. La aceptación y el valor final dependen de propiedad, IMEI, funcionamiento, estado físico e inspección. El MVP no produce devoluciones de dinero ni saldos a favor.

## 4. Lineamientos de garantía

El libro comercial no confirma una duración o cobertura de garantía por referencia. Por eso el asistente debe decir que las condiciones están pendientes y que se deben entregar por escrito antes de pagar o entregar un equipo.

Una política definitiva debe indicar como mínimo:

1. responsable de la garantía;
2. duración y fecha de inicio;
3. partes, fallas o servicios cubiertos;
4. exclusiones;
5. documentos requeridos;
6. canal y lugar de atención;
7. tiempos y procedimiento de reclamación.

### Equipos nuevos

No se debe inferir una duración por la palabra `nuevo`. La cobertura debe aparecer en la cotización o documento de venta final.

### Equipos usados

La inspección pendiente no equivale a certificación. Si existe cobertura para batería, pantalla, cámaras, componentes o daños previos, debe quedar expresamente documentada.

### Reparaciones

Una cobertura solo puede referirse al trabajo y repuesto realmente aprobados. Duración, exclusiones y responsable requieren una política escrita.

### Retoma

Una valoración preliminar no garantiza aceptación ni precio final. Puede cambiar o ser rechazada después de la inspección.

## 5. Soporte técnico de demostración

Para mostrar el flujo del prototipo se definió este perfil:

| Campo | Valor de demostración |
|---|---|
| Técnico | Juan |
| Rol | Técnico de referencia del prototipo |
| Ciudad | Bogotá D. C. |
| Dirección | Calle 00 # 00-00, Bogotá D. C. |
| Estado | Ficticia y no operativa |

**Juan no representa una persona contratada y la dirección no representa un punto de atención real.** El asistente nunca debe recomendar desplazarse allí.

La respuesta correcta es explicar que el perfil existe para la demostración y solicitar confirmación por WhatsApp de un técnico, sede, horario y cita reales.

## 6. Proceso propuesto de soporte

1. Recibir la consulta sin pedir datos sensibles innecesarios.
2. Identificar modelo, capacidad y síntoma declarado sin afirmar un diagnóstico.
3. Confirmar técnico, sede, horario y cita reales por un canal humano.
4. Realizar inspección y diagnóstico.
5. Entregar cotización escrita con trabajo, repuestos, precio, tiempo y garantía aplicable.
6. Intervenir el equipo solo después de la aprobación expresa.
7. Registrar entrega, pruebas y términos de garantía acordados.

Si hay calentamiento extremo, batería inflada, humo, olor inusual o contacto reciente con líquido, el asistente debe recomendar suspender el uso y buscar evaluación técnica segura. No debe dar instrucciones de reparación casera.

## 7. Preguntas que debe poder responder

- Hola, ¿qué puedes hacer?
- ¿Tienen iPhone 18?
- ¿Cuánto cuesta el iPhone 15 de 128 GB?
- ¿Qué diferencia hay entre nuevo y usado?
- ¿Los precios incluyen IVA?
- ¿El stock está confirmado?
- ¿Cómo funciona la retoma?
- ¿Cuándo puedo comparar una reparación?
- ¿Qué garantía tiene un usado?
- ¿Quién presta el soporte técnico?
- ¿Dónde está ubicado Juan?
- ¿Puedo ir directamente al punto de atención?

También conserva el producto durante seguimientos cortos. Por ejemplo, después de consultar `DP-15-PRO-128`, debe entender “¿cuánto cuesta?”, “¿es usado?” y “¿qué garantía tiene?” sin volver a pedir la referencia.

## 8. Modelo local y protección de hechos

El chat se configura con `DIRECTPHONE_ASSISTANT_MODEL=qwen3:1.7b`. El modelo se ejecuta únicamente en Ollama local y redacta respuestas de conversación y catálogo sobre una base ya calculada. No decide productos, precios ni rutas.

Garantía, soporte, emergencias, stock, reparación y retoma se responden directamente desde datos estructurados. Esas respuestas no se entregan al LLM para reescritura, porque una paráfrasis podría cambiar una negación, una condición o una advertencia.

La salida del modelo se descarta cuando repite frases, copia la pregunta, inventa cifras o modelos, agrega disponibilidad, hace una recomendación no autorizada o contradice hechos. En ese caso se muestra la respuesta determinista verificada.

El botón **Nueva conversación** limpia el historial visible y cancela cualquier solicitud pendiente. El chat no persiste mensajes.

## 9. Reemplazo obligatorio antes de producción

Antes de habilitar el asistente para clientes reales:

- reemplazar a Juan por una persona, rol o equipo autorizado;
- eliminar la dirección ficticia y registrar una sede verificada;
- confirmar horarios y reglas de cita;
- aprobar una política comercial y jurídica de garantías;
- definir cobertura específica para equipos nuevos, usados y reparaciones;
- establecer el procedimiento de reclamación;
- revisar los textos con responsables de operaciones y servicio al cliente;
- ejecutar pruebas para verificar que el LLM no mezcle datos de demostración con hechos reales.

Mientras estos puntos no se completen, la interfaz debe mostrar los datos como demostración y remitir toda coordinación real a WhatsApp.
