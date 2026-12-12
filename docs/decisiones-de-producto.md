# Decisiones vigentes de producto y arquitectura

Estas decisiones aplican al MVP local descrito en `DIRECTPHONE_CO_MVP_SPEC.md`. Se revisan si cambia una fuente oficial o el alcance académico.

## D-001 — Conservar el stack existente

- **Decisión:** continuar con Next.js, React y TypeScript; no migrar a otro framework.
- **Motivo:** el repositorio ya tenía interfaz funcional y el alcance no justifica una reconstrucción.

## D-002 — Excel definitivo como única fuente comercial

- **Decisión:** importar `1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx` mediante un proceso validado y reproducible.
- **Consecuencia:** precios y referencias no se duplican en componentes. El libro original permanece intacto y el módulo generado no se edita a mano.

## D-003 — Cantidades ilustrativas, no inventario

- **Decisión:** presentar las 30 unidades del modelo financiero como comparadores: 20 usadas y 10 nuevas.
- **Consecuencia:** ninguna pantalla promete disponibilidad, reserva o entrega. La aplicación no descuenta unidades.

## D-004 — Motor determinista y explicable

- **Decisión:** comparar siempre `BUY_NEW`, `BUY_USED`, `REPAIR` y `TRADE_IN` mediante reglas versionadas.
- **Consecuencia:** una intención inicial orienta, pero no fija la respuesta. Restricciones y evidencia prevalecen sobre el puntaje.

## D-005 — Separar evidencia comercial y supuestos académicos

- **Decisión:** usar el Excel solo para precios de compra y mantener en un catálogo separado las referencias académicas de reparación y retoma.
- **Consecuencia:** las compras muestran precio de catálogo; reparación y retoma muestran `ESTIMATE` y declaran que no son cotizaciones, avalúos ni ofertas. Si falta una coincidencia completa, la cifra permanece pendiente en vez de improvisarse.

## D-006 — Persistencia local en SQLite

- **Decisión:** guardar el piloto en una base local con migraciones, claves foráneas y transacciones.
- **Consecuencia:** los registros sobreviven al navegador y al reinicio del servidor; bases, WAL y exportaciones se excluyen de Git.

## D-007 — Evidencia real separada de demo y pruebas

- **Decisión:** usar modalidades `pilot`, `demo` y `test` separadas.
- **Consecuencia:** solo nueve sesiones `pilot` reales, completas e íntegras pueden satisfacer el criterio técnico 9/9.

## D-008 — Privacidad por minimización

- **Decisión:** identificar participantes únicamente mediante los nueve códigos técnicos.
- **Consecuencia:** no existen campos para nombres, contactos, documentos, fotos o IMEI completo; el propósito libre rechaza patrones comunes de contacto e identificadores largos y requiere control humano para nombres o direcciones no detectables automáticamente.

## D-009 — Administración local protegida

- **Decisión:** restringir reporte y exportación mediante `DIRECTPHONE_ADMIN_KEY` y operación en localhost.
- **Consecuencia:** la clave no se integra al cliente ni se versiona; el MVP no se publica.

## D-010 — WhatsApp opcional

- **Decisión:** preparar o copiar el mensaje, sin envío automático.
- **Consecuencia:** la falta de número no bloquea el piloto y un clic no se registra como venta ni conversación confirmada.

## D-011 — LLM opcional y subordinado al motor

- **Decisión:** usar Ollama en `localhost` con `gemma3:270m` para redactar una explicación personalizada después de que el motor determinista haya fijado ruta, SKU, precio, estado y restricciones.
- **Motivo:** el modelo ocupa aproximadamente 292 MB, soporta más de 140 idiomas y es suficiente para una salida breve; no requiere API key ni genera costo por llamada. `qwen3:0.6b`, de aproximadamente 523 MB, queda como mejora opcional si se necesita más calidad.
- **Consecuencia:** los modos `off`, `shadow` y `assist` permiten desactivar, evaluar o mostrar la explicación sin convertir el runtime local en dependencia del recorrido. Toda salida se valida, tiene fallback determinista y registra procedencia; el LLM nunca modifica stock, garantías, diagnósticos, precios, valoraciones, SKU, estados ni restricciones. La URL se limita a loopback para impedir que esta configuración envíe datos a un host remoto.

## D-012 — Evidencia seudónima, trazable y exportable

- **Decisión:** registrar por sesión el acuse no nominal del aviso, claves de idempotencia, secuencia de eventos e intentos previos; verificar la base en modo de solo lectura.
- **Consecuencia:** un recorrido solo es íntegro si conserva respuestas, recomendación del servidor, eventos ordenados y finalización. El JSON es evidencia técnica restringida; el CSV usa campos analíticos minimizados. Ninguna exportación equivale por sí sola a aprobación académica.

## D-013 — Una compra debe representar una mejora

- **Decisión:** cuando existe un iPhone actual reconocible, aceptar como reemplazo solo una generación posterior o una categoría estrictamente superior dentro de la misma generación.
- **Consecuencia:** desde iPhone 15 se excluyen iPhone 15 base y generaciones anteriores, pero se permiten iPhone 15 Pro/Pro Max y generaciones posteriores. Un modelo no interpretable deja las compras sin evaluar hasta confirmar el dato.

## D-014 — Reparación y retoma permanecen visibles

- **Decisión:** ante una falla única de batería se evalúa reparar y, si existe coincidencia de modelo/capacidad, también entregar el equipo como parte de pago.
- **Consecuencia:** reparar conserva un estimado condicionado a diagnóstico; retoma resta el valor académico al precio de un reemplazo superior y compara la diferencia con el presupuesto. Las dos opciones explican su origen y requieren revisión humana.

## D-015 — Registrar intención sin ejecutar una venta

- **Decisión:** permitir una compra simulada únicamente para referencias `BUY_NEW` o `BUY_USED` existentes en el catálogo, desde la ficha o desde una alternativa válida del motor. El servidor fija la instantánea de producto y precio, distingue el origen, vincula la sesión cuando procede y aplica idempotencia.
- **Consecuencia:** `simulated_purchases` registra confirmaciones de intención sin solicitar datos personales o financieros. El conteo no equivale por sí solo a una tasa de conversión ni a disposición real a pagar. El registro no procesa pagos, no crea un pedido o una venta real, no reserva ni descuenta inventario y no confirma disponibilidad, entrega o garantía. Reparación y retoma permanecen fuera de este flujo y escalan a asesoría humana por WhatsApp.

## D-016 — Reportes descriptivos y descargas locales protegidas

- **Decisión:** incorporar en `/admin` gráficas de conteos descargables como PNG y una exportación XLSX de resumen y registros, manteniendo la misma autenticación local usada por el reporte, CSV y JSON.
- **Consecuencia:** las gráficas de resultados usan únicamente recorridos completados e íntegros, declaran el tamaño de muestra y se presentan como evidencia descriptiva no generalizable. El PNG se genera dentro del navegador sin enviar datos a terceros. El XLSX contiene datos académicos seudónimos y no incorpora la clave administrativa. Una muestra parcial de tres estudiantes de Santo Tomás puede mostrarse como 3/3 para esa universidad, pero el criterio global permanece pendiente en 3/9 hasta completar la distribución 3+3+3. Después de descargarse, los archivos quedan fuera del control de acceso de la aplicación y deben almacenarse localmente con acceso restringido.
