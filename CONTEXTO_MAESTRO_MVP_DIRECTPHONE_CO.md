# Contexto maestro vigente del MVP DirectPhone CO

- **Fecha de corte:** 28 de noviembre de 2026
- **Alcance:** aplicación local para piloto académico presencial
- **Estado del piloto real:** pendiente, 0/9 recorridos

Este documento resume el contexto operativo vigente del repositorio. No reemplaza la especificación funcional, el catálogo original, el código ni los resultados de las pruebas.

## Fuentes de verdad

Ante una discrepancia se aplica esta precedencia:

1. instrucciones explícitas del responsable del proyecto;
2. los requisitos consolidados en `DIRECTPHONE_CO_MVP_SPEC.md`;
3. `../1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx`, sin modificar;
4. contratos, migraciones, reglas y pruebas del código actual;
5. esta documentación de operación.

Los documentos académicos y financieros originales externos al repositorio se conservan sin alteración. Ninguna cifra ausente del Excel definitivo se completa con fuentes sustituidas o no aprobadas.

## Objetivo

DirectPhone CO valida si una guía explicable ayuda a estudiantes universitarios de Bogotá a comparar cuatro rutas:

1. comprar un iPhone nuevo;
2. comprar un iPhone usado;
3. reparar el equipo actual;
4. entregar el equipo actual como parte de pago.

La recomendación usa presupuesto, necesidad, uso, prioridad, urgencia, preferencia y estado declarado del equipo. Es una orientación para revisión humana, no una cotización, un diagnóstico ni una decisión comercial automática.

## Alcance real

- Ejecución exclusivamente local.
- Piloto presencial con nueve estudiantes: tres de Sergio Arboleda, tres de EAN y tres de Santo Tomás.
- Motor determinista con cuatro comparaciones, restricciones, pendientes y versiones trazables.
- Persistencia SQLite de participantes técnicos, sesiones, respuestas, recomendaciones y eventos.
- Catálogo definitivo de 12 referencias y 30 unidades de comparación: 10 referencias usadas/20 unidades y 2 referencias nuevas/10 unidades.
- Regla de mejora: una compra debe subir de generación o, dentro de la misma generación, subir estrictamente de categoría.
- Referencias académicas separadas para comparar reparación y retoma, siempre identificadas como estimaciones sujetas a revisión humana.
- Capa LLM opcional con Ollama local y `gemma3:270m`, gratuita, liviana y subordinada al motor; se utiliza únicamente para redactar la explicación y no requiere API key.
- Consulta y exportación administrativa protegidas por clave local.
- WhatsApp opcional: prepara o copia un mensaje, pero nunca lo envía automáticamente.

No incluye ventas, pagos, reservas, entregas, inventario físico, diagnóstico remoto concluyente, reparación ejecutada, retoma aceptada, validación externa de IMEI ni despliegue público.

## Evidencia comercial disponible

El Excel definitivo es la única fuente aprobada de referencias y precios. Sus cantidades son material simulado para comparación y no disponibilidad física. Los precios incorporan el tratamiento de IVA indicado por la fuente.

El libro vigente sí contiene dos referencias nuevas. No existe una fuente comercial aprobada para:

- tarifas comerciales de reparación;
- avalúos o valores comerciales de retoma;
- batería, IMEI, componentes o estado individual;
- disponibilidad física;
- garantía definitivamente aceptada por unidad.

Para permitir la comparación académica, reparación y retoma usan supuestos configurables en un catálogo separado, marcados como `ESTIMATE`; no se presentan como evidencia del Excel, cotización, avalúo u oferta. Cuando falta una coincidencia completa, el sistema devuelve precio pendiente, estado condicionado o ruta no evaluable.

## Estado técnico

La aplicación usa Next.js 16, React 19, TypeScript, Zod y `node:sqlite`. El flujo disponible comprende inicio, catálogo, ficha transparente, guía, resultado, acceso al piloto y reporte administrativo. El importador valida el libro original y genera un módulo TypeScript reproducible.

La base nueva contiene nueve códigos técnicos y cero recorridos. Solo sesiones reales, modalidad `pilot`, finalizadas e íntegras pueden llevar el resultado a 9/9. Las pruebas y demostraciones se mantienen separadas.

## Criterios permanentes

- No modificar el Excel original ni los documentos académicos externos.
- No inventar precios, stock, garantía, diagnóstico, disponibilidad o evidencia técnica.
- No solicitar nombre, correo, teléfono, documento, foto ni IMEI completo.
- Conservar la diferencia entre ruta solicitada y recomendada.
- Mostrar siempre las cuatro rutas y explicar restricciones e incertidumbre.
- Invalidar y recalcular una recomendación si cambian sus respuestas.
- No declarar el piloto aprobado antes de nueve recorridos reales, íntegros y distribuidos 3+3+3.
- Mantener bases, claves y exportaciones fuera de Git y de servicios públicos.

## Documentos operativos

- `README.md`: instalación, ejecución y límites.
- `docs/reglas-motor.md`: reglas, pesos, restricciones y desempates.
- `docs/matriz-trazabilidad.md`: relación entre requisitos, implementación y pruebas.
- `docs/guia-piloto.md`: procedimiento presencial y cierre 9/9.
- `docs/decisiones-de-producto.md`: decisiones vigentes.
- `docs/hipotesis.md`: supuestos aún no validados.
- `docs/resultados-validacion.md`: comprobaciones técnicas ejecutadas.

El material del prototipo basado en CSV, almacenamiento del navegador y referencias no incluidas en el Excel definitivo fue retirado para evitar que vuelva a tratarse como fuente vigente.
