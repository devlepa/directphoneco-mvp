# Simulación técnica de nueve recorridos

Fecha de ejecución: 28 de noviembre de 2026.

## Alcance y límite

Se ejecutaron nueve recorridos completos con perfiles ficticios y una base SQLite temporal, separada de la base académica. La ejecución usó el catálogo vigente de **12 referencias y 30 unidades**, las reglas jerárquicas de mejora y las estimaciones académicas de reparación/retoma. El modo LLM se fijó en `off`, por lo que todas las decisiones y explicaciones fueron deterministas.

Esta simulación valida el software, pero **no representa participantes reales, no se incorporó a la base académica y no puede usarse como evidencia 9/9 del piloto**.

## Matriz ejecutada

| Código | Necesidad ficticia | Ruta principal | Resultado |
|---|---|---|---|
| `SA-01` | Compra con presupuesto de 999.000 COP | Comprar usado | iPhone 13 mini, `DP-13-MINI-128`, 999.000 COP |
| `SA-02` | Reparación por batería | Reparar | Estimación académica de 280.000 COP, condicionada a diagnóstico |
| `SA-03` | Indecisión con presupuesto de 2.150.000 COP | Comprar usado | iPhone 14 Pro, `DP-14-PRO-128`, 2.148.000 COP |
| `EAN-01` | Retoma de iPhone 12 de 128 GB | Retoma | Reemplazo iPhone 13 mini; diferencia estimada de 49.000 COP |
| `EAN-02` | Compra con preferencia por equipo nuevo | Comprar nuevo | iPhone 18 Pro, `DP-18-PRO-256-NEW`, 5.399.000 COP; condicionada |
| `EAN-03` | Reparación por pantalla y cámara | Reparar | Estimación académica de 950.000 COP; supera el presupuesto declarado |
| `USTA-01` | Indecisión con presupuesto de 900.000 COP | Comprar nuevo | iPhone 18 Pro, 5.399.000 COP; condicionada y fuera de presupuesto |
| `USTA-02` | Retoma con modelo actual no reconocible | Retoma | `NOT_EVALUABLE`; exige confirmar el modelo antes de recomendar reemplazo |
| `USTA-03` | Compra desde iPhone XR | Comprar usado | iPhone 15, `DP-15-128`, 1.849.000 COP |

Las rutas que superan el presupuesto conservan su restricción visible; una ruta principal no equivale a aprobación comercial. Las cifras de reparación y retoma siguen identificadas como estimaciones académicas y requieren diagnóstico o inspección.

## Caso dirigido de coherencia

Se ejecutó además el caso solicitado de un **iPhone 16 de 128 GB con una única falla de batería**. El motor mantuvo visibles y explicadas las dos alternativas:

- `REPAIR`: 280.000 COP como estimación académica, condicionada a diagnóstico;
- `TRADE_IN`: reemplazo por iPhone 16 Pro Max de 256 GB, con diferencia estimada de 749.000 COP después de aplicar el valor académico de retoma.

El iPhone 16 Pro Max es una categoría superior dentro de la misma generación, por lo que cumple la regla de mejora. Ninguna de las dos cifras constituye cotización u oferta.

## Resultado comprobado

```text
completados:                    9/9
íntegros:                       9/9
pendientes:                     0
distribución:                   3 + 3 + 3
meetsTechnicalCriteria:         true
verificationStatus:             meets_technical_criteria
integridad SQLite:              ok
violaciones de claves foráneas: 0
registros JSON:                 9
filas analíticas CSV:           9
```

Cada recomendación conservó las cuatro rutas. Las exportaciones JSON y CSV se generaron desde la base temporal con nueve registros. La base temporal se eliminó al terminar; la comprobación posterior confirmó que la base real siguió en 0/9 y que el intento incompleto de `SA-01` no fue modificado.
