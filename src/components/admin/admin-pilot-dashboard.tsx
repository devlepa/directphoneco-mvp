"use client";

import { useState } from "react";
import {
  AdminReportChart,
  type AdminChartSeries,
} from "@/components/admin/admin-report-chart";
import { formatCop } from "@/lib/currency";

type University = "SERGIO_ARBOLEDA" | "EAN" | "SANTO_TOMAS";

type PilotReportParticipant = {
  code: string;
  university: University;
  universityLabel: string;
  status: "available" | "in_progress" | "completed";
  sessionId: string | null;
  sessionState: "started" | "in_progress" | "completed" | "error" | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationSeconds: number | null;
  appVersion: string | null;
  attemptCount: number;
  controlledRestartCount: number;
  noticeAcknowledged: boolean;
  noticeAcknowledgedAt: string | null;
  noticeVersion: string | null;
  noticeContentHash: string | null;
  requestedRoute: string | null;
  primaryRoute: string | null;
  displayedPriceCop: number | null;
  priceType: string | null;
  ruleVersion: string | null;
  catalogVersion: string | null;
  resultViewed: boolean;
  integral: boolean;
  integrityIssues: string[];
};

type PilotReport = {
  generatedAt: string;
  totalCodes: number;
  completed: number;
  pending: number;
  integral: number;
  errorSessions: number;
  controlledRestarts: number;
  databaseIntegrity: {
    healthy: boolean;
    integrityMessages: string[];
    foreignKeyViolations: number;
  };
  distribution: Record<University, { total: number; completed: number }>;
  verificationStatus:
    | "pending_real_participation"
    | "integrity_errors"
    | "meets_technical_criteria";
  meetsTechnicalCriteria: boolean;
  approvalNotice: string;
  purchaseIntent: {
    sampleSize: number;
    resultViewedParticipants: number;
    simulatedPurchaseParticipants: number;
    simulatedPurchases: number;
    declaredBuyParticipants: number;
    considerationRate: number;
    observedIntentRate: number;
    declaredBuyRate: number;
    considerationToIntentRate: number;
    byCondition: Record<"NEW" | "USED", number>;
    bySource: Record<SimulatedPurchaseSource, number>;
    byUniversity: Record<
      University,
      {
        sampleSize: number;
        simulatedPurchaseParticipants: number;
        observedIntentRate: number;
      }
    >;
  };
  participants: PilotReportParticipant[];
};

type SimulatedPurchaseSource =
  | "PRODUCT_DETAIL"
  | "RECOMMENDATION_PRIMARY"
  | "RECOMMENDATION_ALTERNATIVE";

type SimulatedPurchase = {
  id: string;
  sessionId: string | null;
  productId: string;
  productName: string;
  storageGb: number;
  condition: "NEW" | "USED";
  priceCop: number;
  catalogVersion: string;
  source: SimulatedPurchaseSource;
  status: "confirmed";
  createdAt: string;
};

type SimulatedPurchaseReport = {
  generatedAt: string;
  total: number;
  byCondition: Record<"NEW" | "USED", number>;
  bySource: Record<SimulatedPurchaseSource, number>;
  purchases: SimulatedPurchase[];
};

type CommerceAnalyticsReport = {
  generatedAt: string;
  firstSeenAt: string | null;
  uniqueVisitors: number;
  visits: number;
  pageViews: number;
  purchaseIntentVisitors: number;
  purchaseIntentEvents: number;
  confirmedPurchaseVisitors: number;
  confirmedPurchases: number;
  attributedConfirmedPurchases: number;
  unattributedConfirmedPurchases: number;
  intentRate: number;
  conversionRate: number;
  intentToConfirmationRate: number;
  marketingFunnel: {
    tofuVisitors: number;
    mofuVisitors: number;
    bofuVisitors: number;
    tofuToMofuRate: number;
    mofuToBofuRate: number;
    tofuToBofuRate: number;
  };
};

const universityLabels: Record<University, string> = {
  SERGIO_ARBOLEDA: "Sergio Arboleda",
  EAN: "EAN",
  SANTO_TOMAS: "Santo Tomás",
};

const routeLabels: Record<string, string> = {
  BUY: "Compra",
  UNSURE: "Indeciso",
  BUY_NEW: "Comprar nuevo",
  BUY_USED: "Comprar usado",
  REPAIR: "Reparar",
  TRADE_IN: "Retoma",
};

const integrityLabels: Record<string, string> = {
  NOTICE_NOT_ACKNOWLEDGED: "Aviso académico sin acuse",
  SESSION_NOT_STARTED: "Sesión no iniciada",
  SESSION_NOT_COMPLETED: "Sesión no finalizada",
  RESPONSES_INCOMPLETE: "Respuestas incompletas",
  RECOMMENDATION_INVALID_OR_MISSING: "Recomendación ausente o inválida",
  RESULT_NOT_VIEWED: "Resultado no visualizado",
  ROUTE_SELECTION_EVENT_MISSING: "Selección de necesidad sin evento",
  INFORMATION_CONFIRMATION_EVENT_MISSING: "Confirmación sin evento",
  COMPLETION_EVENT_MISSING: "Finalización sin evento",
  EVENT_SEQUENCE_INVALID: "Secuencia de eventos inválida",
};

const purchaseSourceLabels: Record<SimulatedPurchaseSource, string> = {
  PRODUCT_DETAIL: "Catálogo o ficha",
  RECOMMENDATION_PRIMARY: "Recomendación principal",
  RECOMMENDATION_ALTERNATIVE: "Alternativa del motor",
};

type ReportChart = {
  title: string;
  description: string;
  fileName: string;
  sampleLabel: string;
  note: string;
  generatedLabel: string;
  categories: string[];
  series: AdminChartSeries[];
};

const universityOrder: University[] = [
  "SERGIO_ARBOLEDA",
  "EAN",
  "SANTO_TOMAS",
];

function buildReportChart(report: PilotReport): ReportChart {
  const santoTomasParticipants = report.participants.filter(
    (participant) => participant.university === "SANTO_TOMAS",
  );
  const includedParticipants = santoTomasParticipants.filter(
    (participant) =>
      participant.sessionState === "completed" && participant.integral,
  );
  const excludedParticipants =
    santoTomasParticipants.length - includedParticipants.length;
  const analyticalSample = `Universidad Santo Tomás · n incluido: ${includedParticipants.length} · n excluido: ${excludedParticipants}`;
  const generatedLabel = `Corte: ${dateTime(report.generatedAt)}`;
  const descriptiveNote =
    "Muestra descriptiva de conveniencia de Santo Tomás; resultados no generalizables.";
  const requestedRoutes = ["BUY", "REPAIR", "TRADE_IN", "UNSURE"].map(
    (route) =>
      includedParticipants.filter(
        (participant) => participant.requestedRoute === route,
      ).length,
  );
  const recommendedRoutes = [
    ["BUY_NEW", "BUY_USED"],
    ["REPAIR"],
    ["TRADE_IN"],
    [],
  ].map(
    (routes) =>
      includedParticipants.filter(
        (participant) =>
          participant.primaryRoute !== null &&
          routes.includes(participant.primaryRoute),
      ).length,
  );

  return {
    title: "Rutas solicitadas y recomendadas",
    description:
      "Compara la necesidad expresada al iniciar con la ruta sugerida al finalizar. La compra recomendada agrupa equipos nuevos y usados.",
    fileName: "directphone-rutas-solicitadas-recomendadas.png",
    sampleLabel: analyticalSample,
    note: descriptiveNote,
    generatedLabel,
    categories: ["Compra", "Reparación", "Retoma", "Indecisión"],
    series: [
      {
        label: "Solicitada",
        color: "#171717",
        values: requestedRoutes,
      },
      {
        label: "Recomendada",
        color: "#9a3412",
        values: recommendedRoutes,
      },
    ],
  };
}

function dateTime(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function percentage(value: number) {
  return new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function AdminPilotDashboard() {
  const [key, setKey] = useState("");
  const [report, setReport] = useState<PilotReport | null>(null);
  const [purchaseReport, setPurchaseReport] =
    useState<SimulatedPurchaseReport | null>(null);
  const [commerceReport, setCommerceReport] =
    useState<CommerceAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const reportChart = report ? buildReportChart(report) : null;

  async function loadReport() {
    if (!key.trim()) {
      setError("Ingresa la clave administrativa configurada en el entorno.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const headers = { "x-directphone-admin-key": key };
      const [pilotResponse, purchasesResponse, commerceResponse] = await Promise.all([
        fetch("/api/admin/pilot/report", { cache: "no-store", headers }),
        fetch("/api/admin/purchases/simulated", { cache: "no-store", headers }),
        fetch("/api/admin/analytics/commerce", {
          cache: "no-store",
          headers,
        }),
      ]);
      const [pilotPayload, purchasesPayload, commercePayload] = (await Promise.all([
        pilotResponse.json(),
        purchasesResponse.json(),
        commerceResponse.json(),
      ])) as [
        { data: PilotReport } | { error?: { message?: string } },
        { data: SimulatedPurchaseReport } | { error?: { message?: string } },
        { data: CommerceAnalyticsReport } | { error?: { message?: string } },
      ];

      if (!pilotResponse.ok || !("data" in pilotPayload)) {
        throw new Error(
          "error" in pilotPayload
            ? pilotPayload.error?.message
            : "No fue posible consultar el reporte del piloto.",
        );
      }
      if (!purchasesResponse.ok || !("data" in purchasesPayload)) {
        throw new Error(
          "error" in purchasesPayload
            ? purchasesPayload.error?.message
            : "No fue posible consultar las compras simuladas.",
        );
      }
      if (!commerceResponse.ok || !("data" in commercePayload)) {
        throw new Error(
          "error" in commercePayload
            ? commercePayload.error?.message
            : "No fue posible consultar el embudo comercial.",
        );
      }
      setReport(pilotPayload.data);
      setPurchaseReport(purchasesPayload.data);
      setCommerceReport(commercePayload.data);
    } catch (cause) {
      setReport(null);
      setPurchaseReport(null);
      setCommerceReport(null);
      setError(
        cause instanceof Error ? cause.message : "No fue posible consultar el reporte.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-12 lg:py-16">
      <section className="rounded-[2rem] border border-[color:var(--line)] bg-[color:var(--surface)] p-5 sm:p-8 lg:p-10">
        <div className="grid gap-7 lg:grid-cols-[1fr_26rem] lg:items-center">
          <div>
            <p className="eyebrow">Panel administrativo</p>
            <h1 className="mt-3 font-display text-5xl font-semibold leading-none tracking-[-0.05em] sm:text-6xl">
              Resultados
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[color:var(--muted)] sm:text-lg">
              Consulta el avance y la integridad del piloto junto con las intenciones de
              compra simuladas. Las demostraciones y pruebas no cuentan dentro del 9/9.
            </p>
          </div>
          <div className="w-full rounded-3xl border border-[color:var(--line)] bg-white p-5 shadow-[0_18px_45px_rgba(0,0,0,0.06)] sm:p-6">
            <label className="block">
              <span className="text-sm font-extrabold">Clave administrativa</span>
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={(event) => {
                  setKey(event.target.value);
                  if (!event.target.value) {
                    setReport(null);
                    setPurchaseReport(null);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void loadReport();
                }}
                className="mt-2 min-h-12 w-full rounded-2xl border border-[color:var(--line-strong)] px-4 outline-none focus:border-black focus:ring-4 focus:ring-black/10"
                placeholder="DIRECTPHONE_ADMIN_KEY"
              />
            </label>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadReport()}
              className="mt-3 min-h-11 w-full rounded-full bg-black px-5 text-sm font-black text-white disabled:opacity-50"
            >
              {loading ? "Verificando…" : "Abrir reporte"}
            </button>
            <p className="mt-3 text-xs leading-5 text-[color:var(--muted)]">
              La clave no se guarda en el navegador ni se incluye en las exportaciones.
            </p>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="mt-7 rounded-2xl border border-black bg-white p-4 text-sm font-bold">
          {error}
        </p>
      )}

      {report && purchaseReport && commerceReport && (
        <div className="mt-8 space-y-6 sm:mt-10 sm:space-y-8">
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {[
              [report.completed, `Completados / ${report.totalCodes}`],
              [report.integral, "Registros íntegros"],
              [report.pending, "Códigos pendientes"],
              [report.errorSessions, "Sesiones con error"],
              [report.controlledRestarts, "Reinicios controlados"],
            ].map(([value, label]) => (
              <div key={label} className="rounded-3xl border border-[color:var(--line)] bg-white p-5 sm:p-6">
                <p className="font-display text-4xl font-semibold tracking-[-0.06em] sm:text-5xl">{value}</p>
                <p className="mt-3 text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  {label}
                </p>
              </div>
            ))}
          </section>

          <section className="grid gap-4 md:grid-cols-3">
            {(Object.entries(report.distribution) as Array<
              [University, { total: number; completed: number }]
            >).map(([university, values]) => (
              <div key={university} className="rounded-3xl border border-[color:var(--line)] bg-white p-6">
                <p className="font-extrabold">{universityLabels[university]}</p>
                <p className="mt-4 text-3xl font-black">
                  {values.completed}/{values.total}
                </p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-[color:var(--line)]">
                  <div
                    className="h-full bg-black"
                    style={{ width: `${(values.completed / values.total) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </section>

          {reportChart ? (
            <section aria-labelledby="admin-report-chart-title">
              <div className="max-w-3xl">
                <p className="eyebrow">Comparativo principal</p>
                <h2
                  id="admin-report-chart-title"
                  className="mt-3 text-3xl font-extrabold tracking-[-0.04em]"
                >
                  Lectura de rutas del piloto
                </h2>
                <p className="mt-3 leading-7 text-[color:var(--muted)]">
                  Contrasta lo que las personas solicitaron con la recomendación que
                  recibieron al finalizar su recorrido.
                </p>
              </div>
              <div className="mt-6">
                <AdminReportChart
                  title={reportChart.title}
                  description={reportChart.description}
                  fileName={reportChart.fileName}
                  sampleLabel={reportChart.sampleLabel}
                  note={reportChart.note}
                  generatedLabel={reportChart.generatedLabel}
                  categories={reportChart.categories}
                  series={reportChart.series}
                />
              </div>
            </section>
          ) : null}

          <section
            aria-labelledby="commerce-funnel-title"
            className="overflow-hidden rounded-3xl border border-black bg-white"
          >
            <div className="bg-black p-6 text-white sm:p-8">
              <p className="text-xs font-black uppercase tracking-[0.15em] text-white/55">
                Embudo comercial
              </p>
              <h2
                id="commerce-funnel-title"
                className="mt-3 text-3xl font-extrabold tracking-[-0.04em]"
              >
                TOFU, MOFU y BOFU
              </h2>
              <p className="mt-3 max-w-4xl text-sm leading-6 text-white/65">
                Mide personas únicas que entraron al sitio, personas con intención
                de compra y personas que confirmaron una simulación después de abrir
                el botón de compra.
              </p>
            </div>

            <ol className="grid gap-px bg-[color:var(--line)] md:grid-cols-3">
              {[
                {
                  stage: "TOFU",
                  label: "Entraron al sitio",
                  value: commerceReport.marketingFunnel.tofuVisitors,
                  rate: 100,
                  description:
                    "Visitantes únicos con al menos una página vista registrada.",
                },
                {
                  stage: "MOFU",
                  label: "Mostraron intención",
                  value: commerceReport.marketingFunnel.mofuVisitors,
                  rate: commerceReport.marketingFunnel.tofuToMofuRate,
                  description:
                    "Visitantes únicos que abrieron el botón de simular compra.",
                },
                {
                  stage: "BOFU",
                  label: "Confirmaron simulación",
                  value: commerceReport.marketingFunnel.bofuVisitors,
                  rate: commerceReport.marketingFunnel.tofuToBofuRate,
                  description:
                    "Visitantes con intención previa que confirmaron una compra simulada.",
                },
              ].map((stage) => (
                <li key={stage.stage} className="bg-white p-6 sm:p-8">
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--accent)]">
                    {stage.stage} · {stage.label}
                  </p>
                  <p className="mt-3 font-display text-5xl font-semibold tracking-[-0.06em]">
                    {stage.value}
                  </p>
                  <p className="mt-2 text-sm font-extrabold">
                    {percentage(stage.rate)}% desde el inicio
                  </p>
                  <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
                    {stage.description}
                  </p>
                </li>
              ))}
            </ol>

            <div className="grid gap-px bg-[color:var(--line)] sm:grid-cols-2 lg:grid-cols-4">
              {[
                [commerceReport.visits, "Visitas"],
                [commerceReport.pageViews, "Páginas vistas"],
                [commerceReport.purchaseIntentEvents, "Aperturas de intención"],
                [commerceReport.confirmedPurchases, "Simulaciones confirmadas"],
              ].map(([value, label]) => (
                <div key={label} className="bg-[color:var(--surface)] p-5">
                  <p className="text-2xl font-black">{value}</p>
                  <p className="mt-1 text-xs font-black uppercase tracking-[0.1em] text-[color:var(--muted)]">
                    {label}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[color:var(--line)] p-6 text-sm leading-6 text-[color:var(--muted)] sm:p-8">
              <p>
                Conversión intención → simulación:{" "}
                <strong>
                  {percentage(commerceReport.marketingFunnel.mofuToBofuRate)}%
                </strong>
                . Corte: {dateTime(commerceReport.generatedAt)}.
              </p>
              <p className="mt-2">
                BOFU representa una compra simulada confirmada, no una venta real,
                pago, reserva de inventario ni entrega.
              </p>
            </div>
          </section>

          <section
            aria-labelledby="pilot-purchase-intent-details-title"
            className="overflow-hidden rounded-3xl border border-black bg-white"
          >
            <div className="bg-black p-6 text-white sm:p-8">
              <p className="text-xs font-black uppercase tracking-[0.15em] text-white/55">
                Detalle comercial del piloto
              </p>
              <h2
                id="pilot-purchase-intent-details-title"
                className="mt-3 text-3xl font-extrabold tracking-[-0.04em]"
              >
                Señales de intención en los nueve recorridos
              </h2>
              <p className="mt-3 max-w-4xl text-sm leading-6 text-white/65">
                Desglosa la necesidad declarada, el origen de las simulaciones y la
                condición de los equipos elegidos en las sesiones válidas.
              </p>
            </div>

            <div className="grid gap-4 p-6 sm:p-8 lg:grid-cols-3">
              <article className="rounded-2xl bg-[color:var(--surface)] p-5">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Compra declarada al inicio
                </p>
                <p className="mt-3 text-3xl font-black">
                  {report.purchaseIntent.declaredBuyParticipants}/
                  {report.purchaseIntent.sampleSize}
                </p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {percentage(report.purchaseIntent.declaredBuyRate)}% eligió compra como
                  necesidad inicial. Es una señal declarada, no una etapa del embudo.
                </p>
              </article>
              <article className="rounded-2xl bg-[color:var(--surface)] p-5">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Simulaciones vinculadas
                </p>
                <p className="mt-3 text-3xl font-black">
                  {report.purchaseIntent.simulatedPurchases}
                </p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {report.purchaseIntent.bySource.RECOMMENDATION_PRIMARY} desde la
                  recomendación principal y{" "}
                  {report.purchaseIntent.bySource.RECOMMENDATION_ALTERNATIVE} desde una
                  alternativa; {report.purchaseIntent.bySource.PRODUCT_DETAIL} desde una
                  ficha de producto.
                </p>
              </article>
              <article className="rounded-2xl bg-[color:var(--surface)] p-5">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Condición elegida
                </p>
                <p className="mt-3 text-3xl font-black">
                  {report.purchaseIntent.byCondition.NEW} nuevos ·{" "}
                  {report.purchaseIntent.byCondition.USED} usados
                </p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  Distribución de las simulaciones atribuibles a la muestra histórica.
                </p>
              </article>
            </div>

            <div className="border-t border-[color:var(--line)] px-6 py-6 sm:px-8">
              <p className="text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
                BOFU histórico por universidad
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {universityOrder.map((university) => {
                  const summary = report.purchaseIntent.byUniversity[university];
                  return (
                    <div
                      key={university}
                      className="rounded-2xl border border-[color:var(--line)] p-4"
                    >
                      <p className="text-sm font-extrabold">
                        {universityLabels[university]}
                      </p>
                      <p className="mt-2 text-2xl font-black">
                        {summary.simulatedPurchaseParticipants}/{summary.sampleSize}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">
                        {percentage(summary.observedIntentRate)}% con intención observada
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-5 text-sm leading-6 text-[color:var(--muted)]">
                Una simulación expresa intención, no una venta. Los conteos incluyen
                únicamente registros enlazados a una sesión válida del piloto.
              </p>
            </div>
          </section>

          <section
            aria-labelledby="pilot-funnel-title"
            className="overflow-hidden rounded-3xl border border-[color:var(--line)] bg-white"
          >
            <div className="border-b border-[color:var(--line)] p-6 sm:p-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="eyebrow">Recorrido histórico del piloto</p>
                  <h2
                    id="pilot-funnel-title"
                    className="mt-3 text-3xl font-extrabold tracking-[-0.04em]"
                  >
                    De la participación a la intención
                  </h2>
                  <p className="mt-3 max-w-3xl leading-7 text-[color:var(--muted)]">
                    Resume el avance de las sesiones válidas desde la finalización del
                    recorrido hasta una intención de compra vinculada.
                  </p>
                </div>
                <p className="shrink-0 text-sm text-[color:var(--muted)]">
                  Corte {dateTime(report.generatedAt)}
                </p>
              </div>

              <ol className="mt-7 grid gap-3 lg:grid-cols-3">
                {[
                  {
                    stage: "Inicio",
                    label: "Muestra válida",
                    value: report.purchaseIntent.sampleSize,
                    rate: report.purchaseIntent.sampleSize > 0 ? 100 : 0,
                    description: "Sesiones completadas e íntegras incluidas en el análisis.",
                  },
                  {
                    stage: "Consideración",
                    label: "Resultado consultado",
                    value: report.purchaseIntent.resultViewedParticipants,
                    rate: report.purchaseIntent.considerationRate,
                    description: "Participantes que visualizaron su resultado final.",
                  },
                  {
                    stage: "Intención",
                    label: "Compra simulada",
                    value: report.purchaseIntent.simulatedPurchaseParticipants,
                    rate: report.purchaseIntent.observedIntentRate,
                    description: "Participantes con una simulación vinculada a su sesión.",
                  },
                ].map((stage) => (
                  <li
                    key={stage.stage}
                    className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--surface)] p-5"
                  >
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--muted)]">
                      {stage.stage} · {stage.label}
                    </p>
                    <p className="font-display text-4xl font-semibold tracking-[-0.055em]">
                      {stage.value}
                    </p>
                    <p className="mt-2 text-sm font-extrabold">
                      {percentage(stage.rate)}% de la muestra
                    </p>
                    <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                      {stage.description}
                    </p>
                  </li>
                ))}
              </ol>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  [report.purchaseIntent.sampleSize, "Recorridos válidos"],
                  [report.purchaseIntent.resultViewedParticipants, "Resultados vistos"],
                  [report.purchaseIntent.simulatedPurchaseParticipants, "Personas con intención"],
                  [report.purchaseIntent.simulatedPurchases, "Simulaciones vinculadas"],
                ].map(([value, label]) => (
                  <div key={label} className="rounded-2xl bg-[color:var(--surface)] p-4">
                    <p className="text-2xl font-black">{value}</p>
                    <p className="mt-1 text-[10px] font-black uppercase tracking-[0.1em] text-[color:var(--muted)]">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-px bg-[color:var(--line)] md:grid-cols-3">
              {[
                [
                  report.purchaseIntent.considerationRate,
                  "Muestra → consideración",
                  "Resultados visualizados ÷ sesiones válidas.",
                ],
                [
                  report.purchaseIntent.considerationToIntentRate,
                  "Consideración → intención",
                  "Participantes con simulación ÷ participantes que vieron su resultado.",
                ],
                [
                  report.purchaseIntent.observedIntentRate,
                  "Muestra → intención",
                  "Participantes con simulación ÷ sesiones válidas.",
                ],
              ].map(([value, label, description]) => (
                <article key={label} className="bg-white p-6 sm:p-8">
                  <p className="font-display text-5xl font-semibold tracking-[-0.06em]">
                    {percentage(Number(value))}%
                  </p>
                  <h3 className="mt-3 text-lg font-extrabold">{label}</h3>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                    {description}
                  </p>
                </article>
              ))}
            </div>

            <div className="border-t border-[color:var(--line)] px-6 py-5 text-sm leading-6 text-[color:var(--muted)] sm:px-8">
              <p>
                Cálculo basado en sesiones completadas e íntegras, resultados visualizados
                y simulaciones vinculadas mediante el identificador de sesión. Una
                simulación expresa intención; no equivale a una venta.
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-3xl border border-black bg-white">
            <div className="bg-black p-6 text-white sm:p-8">
              <p className="text-xs font-black uppercase tracking-[0.15em] text-white/55">
                Validación comercial del MVP
              </p>
              <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-[-0.04em]">
                    Intenciones de compra simuladas
                  </h2>
                  <p className="mt-3 max-w-3xl text-sm leading-6 text-white/65">
                    Estos registros sustentan el embudo de conversión, pero no son ventas:
                    no procesan pagos ni reservan inventario.
                  </p>
                </div>
                <p className="shrink-0 text-sm text-white/55">
                  Actualizado el {dateTime(purchaseReport.generatedAt)}
                </p>
              </div>

              <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {[
                  [purchaseReport.total, "Total"],
                  [purchaseReport.byCondition.NEW, "Equipos nuevos"],
                  [purchaseReport.byCondition.USED, "Equipos usados"],
                  [purchaseReport.bySource.PRODUCT_DETAIL, "Catálogo o ficha"],
                  [
                    purchaseReport.bySource.RECOMMENDATION_PRIMARY,
                    "Recomendación principal",
                  ],
                  [
                    purchaseReport.bySource.RECOMMENDATION_ALTERNATIVE,
                    "Alternativas del motor",
                  ],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-white/15 bg-white/[0.06] p-4"
                  >
                    <p className="font-display text-4xl font-semibold tracking-[-0.055em]">
                      {value}
                    </p>
                    <p className="mt-2 text-[10px] font-black uppercase leading-4 tracking-[0.1em] text-white/55">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {purchaseReport.purchases.length === 0 ? (
              <div className="p-8 text-center sm:p-12">
                <h3 className="text-xl font-extrabold">Todavía no hay simulaciones.</h3>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  Aparecerán aquí cuando una persona confirme una intención desde el
                  catálogo, una ficha o el resultado del motor.
                </p>
              </div>
            ) : (
              <>
                <div className="grid gap-3 p-4 md:hidden">
                  {purchaseReport.purchases.map((purchase) => (
                    <article
                      key={purchase.id}
                      className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--surface)] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-black">
                            {purchase.id.slice(0, 8).toUpperCase()}
                          </p>
                          <h3 className="mt-2 text-lg font-extrabold">
                            {purchase.productName} · {purchase.storageGb} GB
                          </h3>
                          <p className="mt-1 font-mono text-[10px] text-[color:var(--muted)]">
                            {purchase.productId}
                          </p>
                        </div>
                        <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.08em]">
                          {purchase.condition === "NEW" ? "Nuevo" : "Usado"}
                        </span>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">
                            Precio
                          </dt>
                          <dd className="mt-1 font-bold">{formatCop(purchase.priceCop)}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">
                            Origen
                          </dt>
                          <dd className="mt-1 font-bold">
                            {purchaseSourceLabels[purchase.source]}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">
                            Sesión
                          </dt>
                          <dd className="mt-1 font-mono text-xs font-bold">
                            {purchase.sessionId
                              ? purchase.sessionId.slice(0, 8).toUpperCase()
                              : "Sin sesión"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">
                            Registrada
                          </dt>
                          <dd className="mt-1 font-bold">{dateTime(purchase.createdAt)}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>

                <div
                  className="hidden overflow-x-auto md:block"
                  tabIndex={0}
                  aria-label="Tabla de intenciones de compra simuladas"
                >
                  <table className="w-full min-w-[68rem] border-collapse text-left text-sm">
                    <thead className="bg-[color:var(--surface)] text-xs uppercase tracking-[0.1em] text-[color:var(--muted)]">
                      <tr>
                        {[
                          "Código",
                          "Producto",
                          "Condición",
                          "Precio",
                          "Origen",
                          "Sesión",
                          "Registrada",
                        ].map((heading) => (
                          <th key={heading} className="whitespace-nowrap px-5 py-4 font-black">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {purchaseReport.purchases.map((purchase) => (
                        <tr
                          key={purchase.id}
                          className="border-t border-[color:var(--line)] align-top"
                        >
                          <td className="px-5 py-5 font-mono text-xs font-black">
                            {purchase.id.slice(0, 8).toUpperCase()}
                          </td>
                          <td className="px-5 py-5">
                            <span className="font-bold">
                              {purchase.productName} · {purchase.storageGb} GB
                            </span>
                            <span className="mt-1 block font-mono text-[10px] text-[color:var(--muted)]">
                              {purchase.productId}
                            </span>
                          </td>
                          <td className="px-5 py-5">
                            {purchase.condition === "NEW" ? "Nuevo" : "Usado"}
                          </td>
                          <td className="whitespace-nowrap px-5 py-5 font-bold">
                            {formatCop(purchase.priceCop)}
                          </td>
                          <td className="px-5 py-5">
                            {purchaseSourceLabels[purchase.source]}
                          </td>
                          <td className="px-5 py-5 font-mono text-xs">
                            {purchase.sessionId
                              ? purchase.sessionId.slice(0, 8).toUpperCase()
                              : "Sin sesión"}
                          </td>
                          <td className="whitespace-nowrap px-5 py-5">
                            {dateTime(purchase.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className="overflow-hidden rounded-3xl border border-[color:var(--line)] bg-white">
            <div className="flex flex-col gap-3 border-b border-[color:var(--line)] p-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-extrabold">Trazabilidad por código</h2>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  Generado el {dateTime(report.generatedAt)}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void loadReport()}
                  className="self-start rounded-full border border-[color:var(--line-strong)] px-5 py-2.5 text-sm font-bold"
                >
                  Actualizar datos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKey("");
                    setReport(null);
                    setPurchaseReport(null);
                    setError("");
                  }}
                  className="self-start rounded-full border border-[color:var(--line-strong)] px-5 py-2.5 text-sm font-bold"
                >
                  Cerrar reporte
                </button>
              </div>
            </div>
            <div className="grid gap-3 p-4 md:hidden">
              {report.participants.map((participant) => (
                <article key={participant.code} className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--surface)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-black">{participant.code}</p>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">{participant.universityLabel}</p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.08em]">
                      {participant.sessionState ?? "Pendiente"}
                    </span>
                  </div>
                  {participant.attemptCount > 0 ? (
                    <p className="mt-2 text-xs text-[color:var(--muted)]">
                      {participant.attemptCount} intento(s)
                      {participant.controlledRestartCount > 0
                        ? ` · ${participant.controlledRestartCount} reinicio(s)`
                        : ""}
                    </p>
                  ) : null}
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Aviso académico</dt>
                      <dd className="mt-1 font-bold">{participant.noticeAcknowledged ? "Registrado" : "No registrado"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Resultado visto</dt>
                      <dd className="mt-1 font-bold">{participant.resultViewed ? "Sí" : "No"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Solicitó</dt>
                      <dd className="mt-1 font-bold">{participant.requestedRoute ? routeLabels[participant.requestedRoute] ?? participant.requestedRoute : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Recomendación</dt>
                      <dd className="mt-1 font-bold">{participant.primaryRoute ? routeLabels[participant.primaryRoute] ?? participant.primaryRoute : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Precio</dt>
                      <dd className="mt-1 font-bold">
                        {participant.displayedPriceCop === null
                          ? participant.priceType === "pending"
                            ? "Pendiente"
                            : "—"
                          : formatCop(participant.displayedPriceCop)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Integridad</dt>
                      <dd className="mt-1 font-bold">{participant.integral ? "Íntegro" : "Incompleto"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-black uppercase tracking-[0.08em] text-[color:var(--muted)]">Finalización</dt>
                      <dd className="mt-1 font-bold">{dateTime(participant.finishedAt)}</dd>
                    </div>
                  </dl>
                  {participant.integrityIssues.length > 0 ? (
                    <p className="mt-3 text-xs leading-5 text-[color:var(--muted)]">
                      {participant.integrityIssues.map((issue) => integrityLabels[issue] ?? issue).join(" · ")}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block" tabIndex={0} aria-label="Tabla de trazabilidad por código">
              <table className="w-full min-w-[76rem] border-collapse text-left text-sm">
                <thead className="bg-[color:var(--surface)] text-xs uppercase tracking-[0.1em] text-[color:var(--muted)]">
                  <tr>
                    {[
                      "Código",
                      "Universidad",
                      "Estado",
                      "Aviso académico",
                      "Ruta solicitada",
                      "Recomendación",
                      "Precio",
                      "Resultado visto",
                      "Integridad",
                      "Finalización",
                    ].map((heading) => (
                      <th key={heading} className="whitespace-nowrap px-5 py-4 font-black">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.participants.map((participant) => (
                    <tr key={participant.code} className="border-t border-[color:var(--line)] align-top">
                      <td className="px-5 py-5 font-black">{participant.code}</td>
                      <td className="px-5 py-5">{participant.universityLabel}</td>
                      <td className="px-5 py-5">
                        <span>{participant.sessionState ?? "Pendiente"}</span>
                        {participant.attemptCount > 0 ? (
                          <span className="mt-1 block text-xs text-[color:var(--muted)]">
                            {participant.attemptCount} intento(s)
                            {participant.controlledRestartCount > 0
                              ? ` · ${participant.controlledRestartCount} reinicio(s)`
                              : ""}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-5">
                        <span className="font-bold">
                          {participant.noticeAcknowledged ? "Registrado" : "No registrado"}
                        </span>
                        {participant.noticeVersion ? (
                          <span className="mt-1 block text-xs text-[color:var(--muted)]">
                            {participant.noticeVersion} · {dateTime(participant.noticeAcknowledgedAt)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-5">
                        {participant.requestedRoute
                          ? routeLabels[participant.requestedRoute] ?? participant.requestedRoute
                          : "—"}
                      </td>
                      <td className="px-5 py-5">
                        {participant.primaryRoute
                          ? routeLabels[participant.primaryRoute] ?? participant.primaryRoute
                          : "—"}
                      </td>
                      <td className="px-5 py-5">
                        {participant.displayedPriceCop === null
                          ? participant.priceType === "pending"
                            ? "Pendiente"
                            : "—"
                          : formatCop(participant.displayedPriceCop)}
                      </td>
                      <td className="px-5 py-5">{participant.resultViewed ? "Sí" : "No"}</td>
                      <td className="px-5 py-5">
                        <span className="font-bold">{participant.integral ? "Íntegro" : "Incompleto"}</span>
                        {participant.integrityIssues.length > 0 && (
                          <ul className="mt-2 max-w-xs space-y-1 text-xs leading-5 text-[color:var(--muted)]">
                            {participant.integrityIssues.map((issue) => (
                              <li key={issue}>— {integrityLabels[issue] ?? issue}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-5">{dateTime(participant.finishedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
