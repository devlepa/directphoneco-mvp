import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { strFromU8, unzipSync } from "fflate";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
export const projectRoot = resolve(scriptDirectory, "..");
export const sourceCatalogFileName =
  "1)DirectPhoneCO_Catalogo_Final_conIVA_clasificado.xlsx";
export const definitiveCatalogWorkbookPath = resolve(
  projectRoot,
  "..",
  sourceCatalogFileName,
);
export const generatedDefinitiveCatalogPath = resolve(
  projectRoot,
  "src/data/definitive-catalog.generated.ts",
);

export const definitiveCatalogSheetName = "Costos e IVA";
export const definitiveCatalogHeaders = [
  "Modelo",
  "Generación",
  "GB",
  "Estado",
  "Grado",
  "Unid.",
  "Compra USD",
  "TRM COP/USD",
  "Compra COP",
  "Sales tax USD",
  "Peso lb",
  "Flete USD",
  "Seguro USD",
  "CIF USD",
  "Arancel %",
  "Arancel USD",
  "Base IVA USD",
  "IVA import. %",
  "IVA import. COP",
  "DIAN COP/ud",
  "Otros COP/ud",
  "Desembolso COP/ud",
  "Costo econ. COP/ud",
  "Competencia COP",
  "Descuento vs competencia",
  "Precio final IVA incl. COP",
  "IVA venta %",
  "Ingreso sin IVA COP/ud",
  "IVA venta COP/ud",
  "IVA import. desc. COP/ud",
  "Saldo IVA COP/ud",
  "Utilidad bruta COP/ud",
  "Margen bruto %",
  "Facturación lote",
  "Desembolso lote",
  "Costo econ. lote",
  "Competidor",
  "URL fuente",
  "Criterio comparativo",
];

const firstDataRow = 4;
const lastDataRow = 15;
const expectedReferenceCount = 12;
const expectedUnitCount = 30;
const expectedConditionUnits = { USED: 20, NEW: 10 };
const expectedRangeCounts = {
  BAJA: { references: 5, units: 10 },
  MEDIA: { references: 5, units: 10 },
  ALTA: { references: 2, units: 10 },
};
const xmlPrefix = "(?:[A-Za-z_][\\w.-]*:)?";

function catalogError(message, rowNumber, field) {
  const rowLabel = rowNumber ? `, fila ${rowNumber}` : "";
  const fieldLabel = field ? `, campo ${field}` : "";
  return new Error(`Catálogo completo${rowLabel}${fieldLabel}: ${message}`);
}

function decodeXml(value) {
  return value
    .replace(/&#x([\dA-Fa-f]+);/g, (_match, codePoint) =>
      String.fromCodePoint(Number.parseInt(codePoint, 16)),
    )
    .replace(/&#(\d+);/g, (_match, codePoint) =>
      String.fromCodePoint(Number.parseInt(codePoint, 10)),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseAttributes(source) {
  const attributes = {};
  const pattern = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const match of source.matchAll(pattern)) {
    attributes[match[1]] = decodeXml(match[2] ?? match[3] ?? "");
  }
  return attributes;
}

function getAttribute(attributes, localName) {
  if (Object.hasOwn(attributes, localName)) return attributes[localName];
  return Object.entries(attributes).find(([name]) =>
    name.endsWith(`:${localName}`),
  )?.[1];
}

function extractTagTexts(xml, localName) {
  const pattern = new RegExp(
    `<${xmlPrefix}${localName}\\b[^>]*>([\\s\\S]*?)<\\/${xmlPrefix}${localName}\\s*>`,
    "g",
  );
  return [...xml.matchAll(pattern)].map((match) =>
    decodeXml(match[1].replace(/<[^>]*>/g, "")),
  );
}

function columnNameToIndex(columnName) {
  let value = 0;
  for (const character of columnName) {
    value = value * 26 + character.charCodeAt(0) - 64;
  }
  return value - 1;
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const pattern = new RegExp(
    `<${xmlPrefix}si\\b[^>]*>([\\s\\S]*?)<\\/${xmlPrefix}si\\s*>`,
    "g",
  );
  return [...xml.matchAll(pattern)].map((item) =>
    extractTagTexts(item[1], "t").join(""),
  );
}

function parseCellValue(body, type, sharedStrings, rowNumber, reference) {
  if (!body) return "";
  if (type === "inlineStr") return extractTagTexts(body, "t").join("");
  const values = extractTagTexts(body, "v");
  const hasFormula = extractTagTexts(body, "f").length > 0;
  if (values.length === 0) {
    if (hasFormula) {
      throw catalogError(
        `la fórmula de ${reference} no tiene un valor calculado guardado.`,
        rowNumber,
      );
    }
    return "";
  }
  const value = values[0];
  if (type === "s") {
    const index = Number(value);
    if (!Number.isInteger(index) || sharedStrings[index] === undefined) {
      throw catalogError(
        `la celda ${reference} apunta a una cadena compartida inexistente.`,
        rowNumber,
      );
    }
    return sharedStrings[index];
  }
  if (type === "b") return value === "1" ? "true" : "false";
  return value;
}

function parseWorksheetRows(xml, sharedStrings) {
  const rowPattern = new RegExp(
    `<${xmlPrefix}row\\b([^>]*?)(?:\\/\\s*>|>([\\s\\S]*?)<\\/${xmlPrefix}row\\s*>)`,
    "g",
  );
  const cellPattern = new RegExp(
    `<${xmlPrefix}c\\b([^>]*?)(?:\\/\\s*>|>([\\s\\S]*?)<\\/${xmlPrefix}c\\s*>)`,
    "g",
  );
  const rows = [];

  for (const rowMatch of xml.matchAll(rowPattern)) {
    const rowNumber = Number(getAttribute(parseAttributes(rowMatch[1]), "r"));
    if (!Number.isInteger(rowNumber) || rowNumber < 1) {
      throw catalogError("se encontró una fila sin número válido.");
    }
    const cells = new Map();
    for (const cellMatch of (rowMatch[2] ?? "").matchAll(cellPattern)) {
      const attributes = parseAttributes(cellMatch[1]);
      const reference = getAttribute(attributes, "r");
      const refMatch = /^([A-Z]+)([1-9]\d*)$/.exec(reference ?? "");
      if (!refMatch || Number(refMatch[2]) !== rowNumber) {
        throw catalogError(
          `se encontró una referencia de celda inválida (${reference ?? "sin referencia"}).`,
          rowNumber,
        );
      }
      const columnIndex = columnNameToIndex(refMatch[1]);
      cells.set(
        columnIndex,
        parseCellValue(
          cellMatch[2] ?? "",
          getAttribute(attributes, "t"),
          sharedStrings,
          rowNumber,
          reference,
        ),
      );
    }
    const maximumColumn = Math.max(-1, ...cells.keys());
    rows.push({
      rowNumber,
      values: Array.from({ length: maximumColumn + 1 }, (_value, index) =>
        cells.get(index) ?? "",
      ),
    });
  }
  return rows;
}

function normalizeWorksheetPath(target) {
  if (target.startsWith("/")) return posix.normalize(target.slice(1));
  if (target.startsWith("xl/")) return posix.normalize(target);
  return posix.normalize(posix.join("xl", target));
}

function findWorksheetPath(workbookXml, relationshipsXml, sheetName) {
  const sheetPattern = new RegExp(`<${xmlPrefix}sheet\\b([^>]*)\\/?>`, "g");
  let relationshipId;
  for (const match of workbookXml.matchAll(sheetPattern)) {
    const attributes = parseAttributes(match[1]);
    if (getAttribute(attributes, "name") === sheetName) {
      relationshipId = getAttribute(attributes, "id");
      break;
    }
  }
  if (!relationshipId) throw catalogError(`no existe la hoja ${sheetName}.`);

  const relationshipPattern = new RegExp(
    `<${xmlPrefix}Relationship\\b([^>]*)\\/?>`,
    "gi",
  );
  for (const match of relationshipsXml.matchAll(relationshipPattern)) {
    const attributes = parseAttributes(match[1]);
    if (getAttribute(attributes, "Id") === relationshipId) {
      const target = getAttribute(attributes, "Target");
      if (target) return normalizeWorksheetPath(target);
    }
  }
  throw catalogError(`la relación de la hoja ${sheetName} no es válida.`);
}

function requiredText(record, field, rowNumber) {
  const value = record[field]?.trim() ?? "";
  if (!value) throw catalogError("el valor es obligatorio.", rowNumber, field);
  return value;
}

function numberValue(record, field, rowNumber, options = {}) {
  const raw = record[field]?.trim() ?? "";
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(raw)) {
    throw catalogError("se esperaba un número no negativo.", rowNumber, field);
  }
  const value = Number(raw);
  const minimum = options.minimum ?? 0;
  if (!Number.isFinite(value) || value < minimum) {
    throw catalogError(`el valor debe ser mayor o igual a ${minimum}.`, rowNumber, field);
  }
  if (options.integer && !Number.isSafeInteger(value)) {
    throw catalogError("se esperaba un entero.", rowNumber, field);
  }
  return value;
}

function sourceRecordFromRow(row) {
  if (row.values.length !== definitiveCatalogHeaders.length) {
    throw catalogError(
      `se esperaban ${definitiveCatalogHeaders.length} columnas y se encontraron ${row.values.length}.`,
      row.rowNumber,
    );
  }
  return Object.fromEntries(
    definitiveCatalogHeaders.map((header, index) => [header, row.values[index]]),
  );
}

function tierFromModel(model) {
  if (/\bPro Max$/i.test(model)) return "PRO_MAX";
  if (/\bPro$/i.test(model)) return "PRO";
  if (/\bPlus$/i.test(model)) return "PLUS";
  if (/\bmini$/i.test(model)) return "MINI";
  if (/\bAir$/i.test(model)) return "AIR";
  if (/\d+e$/i.test(model)) return "VALUE";
  return "STANDARD";
}

function skuFromRecord(model, generation, storageGb, condition) {
  const suffix = model
    .replace(/^iPhone\s+/i, "")
    .replace(String(generation), "")
    .trim()
    .replaceAll(/[^A-Za-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "")
    .toUpperCase();
  return [
    "DP",
    String(generation),
    ...(suffix ? [suffix] : []),
    String(storageGb),
    ...(condition === "NEW" ? ["NEW"] : []),
  ].join("-");
}

function rangeFromPrice(priceCop) {
  if (priceCop <= 2_000_000) return "BAJA";
  if (priceCop <= 4_500_000) return "MEDIA";
  return "ALTA";
}

function normalizeCatalogRecord(record, rowNumber) {
  const model = requiredText(record, "Modelo", rowNumber);
  const generation = numberValue(record, "Generación", rowNumber, {
    integer: true,
    minimum: 1,
  });
  const storageGb = numberValue(record, "GB", rowNumber, {
    integer: true,
    minimum: 1,
  });
  if (!model.startsWith(`iPhone ${generation}`)) {
    throw catalogError(
      "el modelo no coincide con la generación declarada.",
      rowNumber,
      "Modelo",
    );
  }

  const conditionLabel = requiredText(record, "Estado", rowNumber);
  if (conditionLabel !== "Usado" && conditionLabel !== "Nuevo") {
    throw catalogError("usa Usado o Nuevo.", rowNumber, "Estado");
  }
  const condition = conditionLabel === "Nuevo" ? "NEW" : "USED";
  const grade = requiredText(record, "Grado", rowNumber);
  const expectedGrade = condition === "NEW" ? "NEW" : "AB+";
  if (grade !== expectedGrade) {
    throw catalogError(
      `se esperaba el grado ${expectedGrade} para ${conditionLabel}.`,
      rowNumber,
      "Grado",
    );
  }

  const units = numberValue(record, "Unid.", rowNumber, {
    integer: true,
    minimum: 1,
  });
  const finalCop = numberValue(record, "Precio final IVA incl. COP", rowNumber, {
    integer: true,
    minimum: 1,
  });
  const declaredVatRate = numberValue(record, "IVA venta %", rowNumber);
  if (declaredVatRate !== 0 && declaredVatRate !== 0.19) {
    throw catalogError("solo se admite 0 o 0.19.", rowNumber, "IVA venta %");
  }
  const netCop = numberValue(record, "Ingreso sin IVA COP/ud", rowNumber, {
    minimum: 1,
  });
  const vatCop = numberValue(record, "IVA venta COP/ud", rowNumber);
  if (Math.abs(netCop + vatCop - finalCop) > 0.01) {
    throw catalogError(
      "el ingreso sin IVA más el IVA de venta no coincide con el precio final.",
      rowNumber,
      "Precio final IVA incl. COP",
    );
  }

  const sourceUrl = requiredText(record, "URL fuente", rowNumber);
  let parsedUrl;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    throw catalogError("la URL fuente no es válida.", rowNumber, "URL fuente");
  }
  if (parsedUrl.protocol !== "https:") {
    throw catalogError("la URL fuente debe usar HTTPS.", rowNumber, "URL fuente");
  }

  return {
    sku: skuFromRecord(model, generation, storageGb, condition),
    model,
    generation,
    tier: tierFromModel(model),
    storageGb,
    condition,
    conditionLabel,
    declaredGrade: grade,
    range: rangeFromPrice(finalCop),
    comparisonAvailability: {
      kind: "CATALOG_COMPARISON",
      units,
      isPhysicalInventoryConfirmed: false,
      availableForImmediateDelivery: false,
    },
    price: {
      currency: "COP",
      finalCop,
      declaredVatRate,
      netCop,
      vatCop,
      includesDeclaredVatTreatment: true,
      addVatOnDisplay: false,
      kind: "APPROVED_REFERENCE",
    },
    commercialEvidence: {
      competitor: requiredText(record, "Competidor", rowNumber),
      sourceUrl,
      comparisonCriterion: requiredText(record, "Criterio comparativo", rowNumber),
      sourceSheet: definitiveCatalogSheetName,
      sourceRow: rowNumber,
      grossMarginDeclared: numberValue(record, "Margen bruto %", rowNumber),
    },
  };
}

export function validateDefinitiveCatalogRows(rows) {
  const headerRow = rows.find((row) => row.rowNumber === 3);
  if (
    !headerRow ||
    headerRow.values.length !== definitiveCatalogHeaders.length ||
    definitiveCatalogHeaders.some(
      (header, index) => headerRow.values[index]?.trim() !== header,
    )
  ) {
    throw catalogError(
      `los encabezados de la fila 3 deben coincidir exactamente con: ${definitiveCatalogHeaders.join(", ")}.`,
      3,
    );
  }

  const dataRows = rows.filter(
    (row) => row.rowNumber >= firstDataRow && row.rowNumber <= lastDataRow,
  );
  if (dataRows.length !== expectedReferenceCount) {
    throw catalogError(
      `se esperaban ${expectedReferenceCount} referencias entre las filas ${firstDataRow} y ${lastDataRow}, y se encontraron ${dataRows.length}.`,
    );
  }

  const seenModels = new Map();
  const entries = dataRows.map((row) => {
    const entry = normalizeCatalogRecord(sourceRecordFromRow(row), row.rowNumber);
    const key = `${entry.model}\u0000${entry.storageGb}\u0000${entry.condition}`;
    if (seenModels.has(key)) {
      throw catalogError(
        `modelo, capacidad y condición duplicados; ya aparecen en la fila ${seenModels.get(key)}.`,
        row.rowNumber,
        "Modelo",
      );
    }
    seenModels.set(key, row.rowNumber);
    return entry;
  });

  const unitCount = entries.reduce(
    (total, entry) => total + entry.comparisonAvailability.units,
    0,
  );
  if (unitCount !== expectedUnitCount) {
    throw catalogError(
      `se esperaban ${expectedUnitCount} unidades y se encontraron ${unitCount}.`,
    );
  }

  for (const condition of ["USED", "NEW"]) {
    const units = entries
      .filter((entry) => entry.condition === condition)
      .reduce((total, entry) => total + entry.comparisonAvailability.units, 0);
    if (units !== expectedConditionUnits[condition]) {
      throw catalogError(
        `la condición ${condition} debe sumar ${expectedConditionUnits[condition]} unidades y suma ${units}.`,
      );
    }
  }

  for (const range of ["BAJA", "MEDIA", "ALTA"]) {
    const rangeEntries = entries.filter((entry) => entry.range === range);
    const units = rangeEntries.reduce(
      (total, entry) => total + entry.comparisonAvailability.units,
      0,
    );
    const expected = expectedRangeCounts[range];
    if (rangeEntries.length !== expected.references || units !== expected.units) {
      throw catalogError(
        `la gama ${range} debe tener ${expected.references} referencias y ${expected.units} unidades.`,
      );
    }
  }

  const totalRow = rows.find((row) => row.rowNumber === 16);
  if (!totalRow || Number(totalRow.values[5]) !== expectedUnitCount) {
    throw catalogError("la fila TOTAL LOTE no confirma 30 unidades.", 16, "Unid.");
  }
  return entries;
}

export function parseDefinitiveCatalogWorkbook(input, options = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let archive;
  try {
    archive = unzipSync(bytes);
  } catch (error) {
    throw catalogError(
      `no fue posible abrir el XLSX: ${error instanceof Error ? error.message : String(error)}.`,
    );
  }
  const readXml = (path, required = true) => {
    const entry = archive[path];
    if (!entry) {
      if (!required) return "";
      throw catalogError(`falta ${path} dentro del XLSX.`);
    }
    return strFromU8(entry);
  };

  const workbookXml = readXml("xl/workbook.xml");
  const relationshipsXml = readXml("xl/_rels/workbook.xml.rels");
  const worksheetPath = findWorksheetPath(
    workbookXml,
    relationshipsXml,
    definitiveCatalogSheetName,
  );
  const rows = parseWorksheetRows(
    readXml(worksheetPath),
    parseSharedStrings(readXml("xl/sharedStrings.xml", false)),
  );
  const entries = validateDefinitiveCatalogRows(rows);
  const sourceSha256 = createHash("sha256").update(bytes).digest("hex");

  return {
    metadata: {
      schemaVersion: 2,
      sourceFile: options.sourceFileName ?? sourceCatalogFileName,
      sourceSha256,
      sheetName: definitiveCatalogSheetName,
      sourceRows: `${firstDataRow}:${lastDataRow}`,
      referenceCount: entries.length,
      comparisonUnitCount: expectedUnitCount,
      conditionUnitCounts: expectedConditionUnits,
      rangeCounts: expectedRangeCounts,
    },
    entries,
    rows,
  };
}

export function renderGeneratedDefinitiveCatalog({ metadata, entries }) {
  return [
    `// Este archivo se genera desde ${metadata.sourceFile}.`,
    "// No lo edites manualmente: ejecuta npm run catalog:import.",
    "// Las unidades del modelo financiero requieren confirmación física y comercial.",
    "",
    `export const generatedDefinitiveCatalogMetadata = ${JSON.stringify(metadata, null, 2)} as const;`,
    "",
    `export const generatedDefinitiveCatalog = ${JSON.stringify(entries, null, 2)} as const;`,
    "",
  ].join("\n");
}

function parseGeneratedJsonExport(source, exportName) {
  const marker = `export const ${exportName} = `;
  const start = source.indexOf(marker);
  if (start < 0) {
    throw catalogError(`el módulo generado no exporta ${exportName}.`);
  }
  const valueStart = start + marker.length;
  const valueEnd = source.indexOf(" as const;", valueStart);
  if (valueEnd < 0) {
    throw catalogError(`la exportación ${exportName} no tiene el formato generado esperado.`);
  }
  try {
    return JSON.parse(source.slice(valueStart, valueEnd));
  } catch {
    throw catalogError(`la exportación ${exportName} no contiene JSON válido.`);
  }
}

/**
 * Validates the committed, generated snapshot when the private source workbook is
 * intentionally absent from a clean deployment checkout. Local development still
 * compares the snapshot byte-for-byte with the workbook whenever it is available.
 */
export function validateGeneratedDefinitiveCatalogSnapshot(source) {
  const metadata = parseGeneratedJsonExport(
    source,
    "generatedDefinitiveCatalogMetadata",
  );
  const entries = parseGeneratedJsonExport(source, "generatedDefinitiveCatalog");

  if (
    !metadata ||
    metadata.schemaVersion !== 2 ||
    !/^[0-9a-f]{64}$/.test(metadata.sourceSha256 ?? "") ||
    metadata.sheetName !== definitiveCatalogSheetName ||
    metadata.sourceRows !== `${firstDataRow}:${lastDataRow}` ||
    metadata.referenceCount !== expectedReferenceCount ||
    metadata.comparisonUnitCount !== expectedUnitCount ||
    metadata.conditionUnitCounts?.USED !== expectedConditionUnits.USED ||
    metadata.conditionUnitCounts?.NEW !== expectedConditionUnits.NEW ||
    metadata.rangeCounts?.BAJA?.references !==
      expectedRangeCounts.BAJA.references ||
    metadata.rangeCounts?.BAJA?.units !== expectedRangeCounts.BAJA.units ||
    metadata.rangeCounts?.MEDIA?.references !==
      expectedRangeCounts.MEDIA.references ||
    metadata.rangeCounts?.MEDIA?.units !== expectedRangeCounts.MEDIA.units ||
    metadata.rangeCounts?.ALTA?.references !==
      expectedRangeCounts.ALTA.references ||
    metadata.rangeCounts?.ALTA?.units !== expectedRangeCounts.ALTA.units
  ) {
    throw catalogError("la metadata del módulo generado no coincide con el contrato vigente.");
  }
  if (!Array.isArray(entries) || entries.length !== expectedReferenceCount) {
    throw catalogError(
      `el módulo generado debe contener ${expectedReferenceCount} referencias.`,
    );
  }

  const seenSkus = new Set();
  for (const [index, entry] of entries.entries()) {
    const expectedRow = firstDataRow + index;
    if (
      !entry ||
      typeof entry.sku !== "string" ||
      seenSkus.has(entry.sku) ||
      !Number.isSafeInteger(entry.storageGb) ||
      entry.storageGb <= 0 ||
      !["USED", "NEW"].includes(entry.condition) ||
      !["BAJA", "MEDIA", "ALTA"].includes(entry.range) ||
      !Number.isSafeInteger(entry.comparisonAvailability?.units) ||
      entry.comparisonAvailability.units <= 0 ||
      entry.comparisonAvailability.isPhysicalInventoryConfirmed !== false ||
      !Number.isSafeInteger(entry.price?.finalCop) ||
      entry.price.finalCop <= 0 ||
      entry.price.includesDeclaredVatTreatment !== true ||
      entry.price.addVatOnDisplay !== false ||
      entry.commercialEvidence?.sourceSheet !== definitiveCatalogSheetName ||
      entry.commercialEvidence?.sourceRow !== expectedRow ||
      !String(entry.commercialEvidence?.sourceUrl ?? "").startsWith("https://")
    ) {
      throw catalogError(
        "una referencia del módulo generado no cumple el contrato vigente.",
        expectedRow,
      );
    }
    seenSkus.add(entry.sku);
  }

  const unitCount = entries.reduce(
    (total, entry) => total + entry.comparisonAvailability.units,
    0,
  );
  if (unitCount !== expectedUnitCount) {
    throw catalogError(
      `el módulo generado debe sumar ${expectedUnitCount} unidades y suma ${unitCount}.`,
    );
  }
  for (const condition of ["USED", "NEW"]) {
    const units = entries
      .filter((entry) => entry.condition === condition)
      .reduce((total, entry) => total + entry.comparisonAvailability.units, 0);
    if (units !== expectedConditionUnits[condition]) {
      throw catalogError(
        `el módulo generado debe sumar ${expectedConditionUnits[condition]} unidades ${condition}.`,
      );
    }
  }
  for (const range of ["BAJA", "MEDIA", "ALTA"]) {
    const rangeEntries = entries.filter((entry) => entry.range === range);
    const units = rangeEntries.reduce(
      (total, entry) => total + entry.comparisonAvailability.units,
      0,
    );
    const expected = expectedRangeCounts[range];
    if (rangeEntries.length !== expected.references || units !== expected.units) {
      throw catalogError(
        `el módulo generado no conserva la distribución esperada para la gama ${range}.`,
      );
    }
  }

  return { metadata, entries };
}

function writeIfChanged(outputPath, content) {
  if (existsSync(outputPath) && readFileSync(outputPath, "utf8") === content) {
    return false;
  }
  const temporaryPath = `${outputPath}.tmp-${process.pid}`;
  try {
    writeFileSync(temporaryPath, content, "utf8");
    renameSync(temporaryPath, outputPath);
  } finally {
    if (existsSync(temporaryPath)) unlinkSync(temporaryPath);
  }
  return true;
}

export function importDefinitiveCatalog(options = {}) {
  const inputPath = options.inputPath ?? definitiveCatalogWorkbookPath;
  const outputPath = options.outputPath ?? generatedDefinitiveCatalogPath;
  if (!existsSync(inputPath)) {
    if (options.checkOnly && options.inputPath === undefined && existsSync(outputPath)) {
      const snapshot = validateGeneratedDefinitiveCatalogSnapshot(
        readFileSync(outputPath, "utf8"),
      );
      return {
        count: snapshot.entries.length,
        comparisonUnits: snapshot.metadata.comparisonUnitCount,
        updated: false,
        outputPath,
        sourceWorkbookAvailable: false,
      };
    }
    throw new Error(`No se encontró el libro fuente del catálogo en ${inputPath}.`);
  }
  const workbook = parseDefinitiveCatalogWorkbook(readFileSync(inputPath), {
    sourceFileName: basename(inputPath),
  });
  const generated = renderGeneratedDefinitiveCatalog(workbook);
  if (options.checkOnly) {
    if (!existsSync(outputPath) || readFileSync(outputPath, "utf8") !== generated) {
      throw new Error(
        "El catálogo completo generado está desactualizado. Ejecuta npm run catalog:import.",
      );
    }
    return {
      count: workbook.entries.length,
      comparisonUnits: workbook.metadata.comparisonUnitCount,
      updated: false,
      outputPath,
      sourceWorkbookAvailable: true,
    };
  }
  return {
    count: workbook.entries.length,
    comparisonUnits: workbook.metadata.comparisonUnitCount,
    updated: writeIfChanged(outputPath, generated),
    outputPath,
    sourceWorkbookAvailable: true,
  };
}

function parseCliArguments(argumentsList) {
  let checkOnly = false;
  let inputPath;
  for (let index = 0; index < argumentsList.length; index += 1) {
    const argument = argumentsList[index];
    if (argument === "--check") {
      checkOnly = true;
    } else if (argument === "--input" && argumentsList[index + 1]) {
      inputPath = resolve(argumentsList[index + 1]);
      index += 1;
    } else {
      throw new Error(`Argumento no reconocido: ${argument}`);
    }
  }
  return { checkOnly, inputPath };
}

const invokedAsScript =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedAsScript) {
  try {
    const result = importDefinitiveCatalog(
      parseCliArguments(process.argv.slice(2)),
    );
    console.log(
      `Catálogo completo válido: ${result.count} referencias, ${result.comparisonUnits} unidades${result.updated ? "; archivo generado actualizado" : ""}${result.sourceWorkbookAvailable === false ? "; snapshot generado verificado (libro fuente no incluido en este entorno)" : ""}.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
