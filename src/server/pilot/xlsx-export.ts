import { strToU8, zipSync } from "fflate";
import type { PilotExportRecord, PilotReport } from "./types";

type CellValue = string | number | boolean | null | undefined;
type Cell = { value: CellValue; style?: number };
type Row = Array<CellValue | Cell>;

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const universityLabels = {
  SERGIO_ARBOLEDA: "Universidad Sergio Arboleda",
  EAN: "Universidad EAN",
  SANTO_TOMAS: "Universidad Santo Tomás",
} as const;

const routeLabels: Record<string, string> = {
  BUY: "Compra",
  UNSURE: "Indeciso",
  BUY_NEW: "Comprar nuevo",
  BUY_USED: "Comprar usado",
  REPAIR: "Reparar",
  TRADE_IN: "Retoma",
};

function xml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnName(index: number): string {
  let value = index + 1;
  let name = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function normalizedCell(input: CellValue | Cell): Cell {
  if (
    input !== null &&
    typeof input === "object" &&
    "value" in input
  ) {
    return input;
  }
  return { value: input };
}

function displayValue(value: CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  return String(value);
}

function cellXml(input: CellValue | Cell, column: number, row: number): string {
  const cell = normalizedCell(input);
  const reference = `${columnName(column)}${row}`;
  const style = cell.style === undefined ? "" : ` s="${cell.style}"`;
  if (cell.value === null || cell.value === undefined || cell.value === "") {
    return `<c r="${reference}"${style}/>`;
  }
  if (typeof cell.value === "number" && Number.isFinite(cell.value)) {
    return `<c r="${reference}"${style}><v>${cell.value}</v></c>`;
  }
  const value = xml(displayValue(cell.value));
  return `<c r="${reference}" t="inlineStr"${style}><is><t xml:space="preserve">${value}</t></is></c>`;
}

function worksheetXml(
  rows: Row[],
  options: {
    freezeHeader?: boolean;
    autoFilter?: boolean;
    merges?: string[];
  } = {},
): string {
  const columnCount = Math.max(1, ...rows.map((row) => row.length));
  const rowCount = Math.max(1, rows.length);
  const lastCell = `${columnName(columnCount - 1)}${rowCount}`;
  const widths = Array.from({ length: columnCount }, (_, column) => {
    const length = Math.max(
      8,
      ...rows.map((row) =>
        displayValue(normalizedCell(row[column]).value).length,
      ),
    );
    return Math.min(48, length + 2);
  });
  const sheetViews = options.freezeHeader
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  const columns = widths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
    )
    .join("");
  const sheetRows = rows
    .map(
      (row, index) =>
        `<row r="${index + 1}">${row
          .map((cell, column) => cellXml(cell, column, index + 1))
          .join("")}</row>`,
    )
    .join("");
  const merges = options.merges?.length
    ? `<mergeCells count="${options.merges.length}">${options.merges
        .map((reference) => `<mergeCell ref="${reference}"/>`)
        .join("")}</mergeCells>`
    : "";
  const autoFilter = options.autoFilter
    ? `<autoFilter ref="A1:${lastCell}"/>`
    : "";

  return `${XML_HEADER}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastCell}"/>${sheetViews}<sheetFormatPr defaultRowHeight="15"/><cols>${columns}</cols><sheetData>${sheetRows}</sheetData>${merges}${autoFilter}</worksheet>`;
}

function routeLabel(value: string | null | undefined): string {
  if (!value) return "";
  return routeLabels[value] ?? value;
}

function statusFor(
  record: PilotExportRecord,
  route: "BUY_NEW" | "BUY_USED" | "REPAIR" | "TRADE_IN",
): string {
  return (
    record.recommendation?.alternativesEvaluated.find(
      (alternative) => alternative.route === route,
    )?.status ?? ""
  );
}

function summaryRows(report: PilotReport, records: PilotExportRecord[]): Row[] {
  const header = (values: CellValue[]): Row =>
    values.map((value) => ({ value, style: 1 }));
  const validResults = records.filter(
    (record) => record.sessionState === "completed" && record.integral,
  );
  const rows: Row[] = [
    [{ value: "DirectPhone CO · Resultados del piloto", style: 2 }],
    ["Generado UTC", report.generatedAt],
    [
      "Clasificación",
      "Datos académicos seudónimos y restringidos. Mantener local y no publicar.",
    ],
    [],
    header(["Métrica", "Resultado"]),
    ["Códigos totales", report.totalCodes],
    ["Completados", report.completed],
    ["Pendientes", report.pending],
    ["Registros íntegros", report.integral],
    ["Resultados incluidos en análisis", validResults.length],
    ["Códigos excluidos del análisis", records.length - validResults.length],
    ["Sesiones con error", report.errorSessions],
    ["Reinicios controlados", report.controlledRestarts],
    ["Base SQLite íntegra", report.databaseIntegrity.healthy],
    [
      "Violaciones de claves foráneas",
      report.databaseIntegrity.foreignKeyViolations,
    ],
    ["Estado de verificación", report.verificationStatus],
    [],
    header(["Universidad", "Códigos", "Completados", "Pendientes"]),
  ];

  for (const university of ["SERGIO_ARBOLEDA", "EAN", "SANTO_TOMAS"] as const) {
    const distribution = report.distribution[university];
    rows.push([
      universityLabels[university],
      distribution.total,
      distribution.completed,
      distribution.total - distribution.completed,
    ]);
  }

  rows.push(
    [],
    header(["Ruta solicitada (completados íntegros)", "Cantidad"]),
  );
  for (const route of ["BUY", "REPAIR", "TRADE_IN", "UNSURE"] as const) {
    rows.push([
      routeLabels[route],
      validResults.filter(
        (record) => record.responses?.routeRequested === route,
      ).length,
    ]);
  }

  rows.push(
    [],
    header(["Ruta recomendada (completados íntegros)", "Cantidad"]),
  );
  for (const route of ["BUY_NEW", "BUY_USED", "REPAIR", "TRADE_IN"] as const) {
    rows.push([
      routeLabels[route],
      validResults.filter(
        (record) => record.recommendation?.primaryRoute === route,
      ).length,
    ]);
  }
  return rows;
}

function registryRows(records: PilotExportRecord[]): Row[] {
  const rows: Row[] = [
    [
      "Código",
      "Universidad",
      "Estado participante",
      "Estado sesión",
      "Completado",
      "Registro íntegro",
      "Problemas de integridad",
    ].map((value) => ({ value, style: 1 })),
  ];

  for (const record of records) {
    rows.push([
      record.code,
      record.universityLabel,
      record.status,
      record.sessionState,
      record.sessionState === "completed",
      record.integral,
      record.integrityIssues.join(" | "),
    ]);
  }
  return rows;
}

function resultsRows(records: PilotExportRecord[]): Row[] {
  const headers = [
    "Código",
    "Universidad",
    "Ruta solicitada",
    "Ruta recomendada",
    "Presupuesto (COP)",
    "Uso principal",
    "Prioridad",
    "Urgencia",
    "Preferencia de condición",
    "Tiene iPhone actual",
    "Capacidad actual (GB)",
    "Batería declarada (%)",
    "Problemas declarados",
    "Producto recomendado",
    "Precio mostrado (COP)",
    "Tipo de precio",
    "Requiere revisión humana",
    "Estado comprar nuevo",
    "Estado comprar usado",
    "Estado reparar",
    "Estado retoma",
    "Origen narrativa",
    "Modelo LLM",
  ];
  const rows: Row[] = [headers.map((value) => ({ value, style: 1 }))];

  for (const record of records.filter(
    (entry) => entry.sessionState === "completed" && entry.integral,
  )) {
    const recommendation = record.recommendation;
    const responses = record.responses;
    rows.push([
      record.code,
      record.universityLabel,
      routeLabel(responses?.routeRequested),
      routeLabel(recommendation?.primaryRoute),
      responses?.budgetCop === undefined
        ? null
        : { value: responses.budgetCop, style: 3 },
      responses?.primaryUse,
      responses?.priority,
      responses?.urgency,
      responses?.conditionPreference,
      responses?.hasCurrentIphone,
      responses?.currentStorageGb,
      responses?.batteryDeclared,
      responses?.declaredProblems?.join(" | "),
      recommendation?.recommendedProductId,
      recommendation?.displayedPriceCop === null
        ? null
        : { value: recommendation?.displayedPriceCop, style: 3 },
      recommendation?.priceType,
      recommendation?.requiresHumanReview,
      statusFor(record, "BUY_NEW"),
      statusFor(record, "BUY_USED"),
      statusFor(record, "REPAIR"),
      statusFor(record, "TRADE_IN"),
      recommendation?.narrativeSource,
      recommendation?.llmMetadata?.model,
    ]);
  }
  return rows;
}

function traceabilityRows(records: PilotExportRecord[]): Row[] {
  const headers = [
    "Código",
    "Universidad",
    "Inicio UTC",
    "Finalización UTC",
    "Duración (segundos)",
    "Intentos",
    "Reinicios controlados",
    "Aviso reconocido",
    "Versión aviso",
    "Resultado visualizado",
    "WhatsApp preparado",
    "WhatsApp abierto",
    "Cantidad de eventos",
    "Versión app",
    "Versión respuestas",
    "Versión reglas",
    "Versión catálogo",
  ];
  const rows: Row[] = [headers.map((value) => ({ value, style: 1 }))];

  for (const record of records) {
    const eventTypes = new Set(record.events.map((event) => event.type));
    rows.push([
      record.code,
      record.universityLabel,
      record.startedAt,
      record.finishedAt,
      record.durationSeconds,
      record.attemptCount,
      record.controlledRestartCount,
      record.noticeAcknowledged,
      record.noticeVersion,
      record.resultViewed,
      eventTypes.has("WHATSAPP_PREPARED"),
      eventTypes.has("WHATSAPP_OPENED"),
      record.events.length,
      record.appVersion,
      record.responses?.schemaVersion,
      record.ruleVersion,
      record.catalogVersion,
    ]);
  }
  return rows;
}

export function buildPilotXlsx(
  report: PilotReport,
  records: PilotExportRecord[],
): Uint8Array {
  const createdAt = xml(report.generatedAt);
  const files = {
    "[Content_Types].xml": strToU8(
      `${XML_HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
    ),
    "docProps/app.xml": strToU8(
      `${XML_HEADER}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>DirectPhone CO</Application><AppVersion>1.0</AppVersion></Properties>`,
    ),
    "docProps/core.xml": strToU8(
      `${XML_HEADER}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Resultados del piloto DirectPhone CO</dc:title><dc:creator>DirectPhone CO</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${createdAt}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${createdAt}</dcterms:modified></cp:coreProperties>`,
    ),
    "xl/workbook.xml": strToU8(
      `${XML_HEADER}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets><sheet name="Resumen" sheetId="1" r:id="rId1"/><sheet name="Registros" sheetId="2" r:id="rId2"/><sheet name="Resultados" sheetId="3" r:id="rId3"/><sheet name="Trazabilidad" sheetId="4" r:id="rId4"/></sheets><calcPr calcId="191029"/></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/><Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(
      `${XML_HEADER}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#\,##0 &quot;COP&quot;"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Arial"/></font><font><b/><sz val="16"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF111111"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      worksheetXml(summaryRows(report, records), { merges: ["A1:D1"] }),
    ),
    "xl/worksheets/sheet2.xml": strToU8(
      worksheetXml(registryRows(records), {
        autoFilter: true,
        freezeHeader: true,
      }),
    ),
    "xl/worksheets/sheet3.xml": strToU8(
      worksheetXml(resultsRows(records), {
        autoFilter: true,
        freezeHeader: true,
      }),
    ),
    "xl/worksheets/sheet4.xml": strToU8(
      worksheetXml(traceabilityRows(records), {
        autoFilter: true,
        freezeHeader: true,
      }),
    ),
  };

  return zipSync(files, { level: 6 });
}
