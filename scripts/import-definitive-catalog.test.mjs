import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  definitiveCatalogWorkbookPath,
  importDefinitiveCatalog,
  parseDefinitiveCatalogWorkbook,
  renderGeneratedDefinitiveCatalog,
  validateDefinitiveCatalogRows,
  validateGeneratedDefinitiveCatalogSnapshot,
} from "./import-definitive-catalog.mjs";

function parseSource() {
  return parseDefinitiveCatalogWorkbook(
    readFileSync(definitiveCatalogWorkbookPath),
  );
}

test("importa las 12 referencias y las 30 unidades del libro completo", () => {
  const workbook = parseSource();

  assert.equal(workbook.metadata.referenceCount, 12);
  assert.equal(workbook.metadata.comparisonUnitCount, 30);
  assert.deepEqual(workbook.metadata.conditionUnitCounts, {
    USED: 20,
    NEW: 10,
  });
  assert.deepEqual(workbook.metadata.rangeCounts, {
    BAJA: { references: 5, units: 10 },
    MEDIA: { references: 5, units: 10 },
    ALTA: { references: 2, units: 10 },
  });
});

test("incluye las referencias antes omitidas y los dos iPhone nuevos", () => {
  const { entries } = parseSource();
  const byModel = Object.fromEntries(entries.map((entry) => [entry.model, entry]));

  assert.equal(byModel["iPhone 15 Pro"].price.finalCop, 2_249_000);
  assert.equal(byModel["iPhone 16 Pro Max"].price.finalCop, 3_199_000);
  assert.equal(byModel["iPhone 18 Pro"].condition, "NEW");
  assert.equal(byModel["iPhone 18 Pro"].comparisonAvailability.units, 6);
  assert.equal(byModel["iPhone 18 Pro"].price.finalCop, 5_399_000);
  assert.equal(byModel["iPhone 18 Pro Max"].condition, "NEW");
  assert.equal(byModel["iPhone 18 Pro Max"].comparisonAvailability.units, 4);
  assert.equal(byModel["iPhone 18 Pro Max"].price.finalCop, 5_899_000);
});

test("conserva trazabilidad exacta a Costos e IVA filas 4 a 15", () => {
  const { entries, metadata } = parseSource();

  assert.equal(metadata.sheetName, "Costos e IVA");
  assert.equal(metadata.sourceRows, "4:15");
  assert.deepEqual(
    entries.map((entry) => entry.commercialEvidence.sourceRow),
    [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  );
  assert.ok(
    entries.every((entry) => entry.commercialEvidence.sourceUrl.startsWith("https://")),
  );
});

test("rechaza que falte cualquiera de las doce filas comerciales", () => {
  const workbook = parseSource();
  const rows = workbook.rows.filter((row) => row.rowNumber !== 14);

  assert.throws(
    () => validateDefinitiveCatalogRows(rows),
    /se esperaban 12 referencias/,
  );
});

test("rechaza un total de lote distinto de 30 unidades", () => {
  const workbook = parseSource();
  const rows = structuredClone(workbook.rows);
  const total = rows.find((row) => row.rowNumber === 16);
  total.values[5] = "29";

  assert.throws(
    () => validateDefinitiveCatalogRows(rows),
    /TOTAL LOTE no confirma 30 unidades/,
  );
});

test("genera TypeScript determinista con el SHA del libro fuente", () => {
  const workbook = parseSource();
  const first = renderGeneratedDefinitiveCatalog(workbook);
  const second = renderGeneratedDefinitiveCatalog(workbook);

  assert.equal(first, second);
  assert.match(first, new RegExp(workbook.metadata.sourceSha256));
  assert.match(first, /"comparisonUnitCount": 30/);
});

test("valida el snapshot TypeScript sin depender del XLSX durante el despliegue", () => {
  const workbook = parseSource();
  const snapshot = validateGeneratedDefinitiveCatalogSnapshot(
    renderGeneratedDefinitiveCatalog(workbook),
  );

  assert.equal(snapshot.entries.length, 12);
  assert.equal(snapshot.metadata.comparisonUnitCount, 30);
});

test("checkOnly confirma que el XLSX completo y el módulo generado coinciden", () => {
  const result = importDefinitiveCatalog({ checkOnly: true });
  assert.deepEqual(
    { count: result.count, comparisonUnits: result.comparisonUnits },
    { count: 12, comparisonUnits: 30 },
  );
});

test("checkOnly detecta una salida obsoleta sin modificarla", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "directphone-full-catalog-"));
  const outputPath = join(directory, "catalog.generated.ts");
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  assert.throws(
    () => importDefinitiveCatalog({ outputPath, checkOnly: true }),
    /catálogo completo generado está desactualizado/i,
  );
});
