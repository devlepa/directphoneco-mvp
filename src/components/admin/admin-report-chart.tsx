"use client";

import { useId, useRef, useState } from "react";

export type AdminChartSeries = {
  label: string;
  color: string;
  values: number[];
};

type AdminReportChartProps = {
  title: string;
  description: string;
  fileName: string;
  sampleLabel: string;
  note: string;
  generatedLabel: string;
  categories: string[];
  series: AdminChartSeries[];
};

const VIEWBOX_WIDTH = 900;
const LABEL_WIDTH = 205;
const PLOT_WIDTH = 610;
const TOP_SPACE = 180;
const CATEGORY_HEIGHT = 92;
const BOTTOM_SPACE = 34;

function sanitizedId(value: string) {
  return value.replaceAll(":", "").replaceAll(" ", "-");
}

function wrapSvgText(value: string, maximumCharacters = 105) {
  const words = value.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maximumCharacters || !current) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  return lines;
}

async function svgToPng(svg: SVGSVGElement, fileName: string) {
  const viewBox = svg.viewBox.baseVal;
  const width = viewBox.width || VIEWBOX_WIDTH;
  const height = viewBox.height || 480;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const serialized = new XMLSerializer().serializeToString(clone);
  const source = new Blob([serialized], {
    type: "image/svg+xml;charset=utf-8",
  });
  const sourceUrl = URL.createObjectURL(source);

  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("No fue posible preparar la gráfica."));
      image.src = sourceUrl;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("El navegador no permite exportar esta gráfica.");

    context.scale(scale, scale);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No fue posible generar el archivo PNG."));
      }, "image/png");
    });
    const downloadUrl = URL.createObjectURL(png);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = fileName.endsWith(".png") ? fileName : `${fileName}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1_000);
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

export function AdminReportChart({
  title,
  description,
  fileName,
  sampleLabel,
  note,
  generatedLabel,
  categories,
  series,
}: AdminReportChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const reactId = useId();
  const chartId = sanitizedId(reactId);
  const [downloadState, setDownloadState] = useState<
    "idle" | "downloading" | "done" | "error"
  >("idle");
  const [downloadError, setDownloadError] = useState("");

  const safeSeries = series.filter(
    (entry) => entry.values.length === categories.length,
  );
  const maximum = Math.max(
    1,
    ...safeSeries.flatMap((entry) => entry.values.map((value) => Math.max(0, value))),
  );
  const chartHeight =
    TOP_SPACE + categories.length * CATEGORY_HEIGHT + BOTTOM_SPACE;
  const seriesCount = Math.max(1, safeSeries.length);
  const availableBarsHeight = 58;
  const barGap = safeSeries.length > 1 ? 7 : 0;
  const barHeight = Math.min(
    24,
    (availableBarsHeight - barGap * (seriesCount - 1)) / seriesCount,
  );
  const noteLines = wrapSvgText(note).slice(0, 2);
  const dataSummary = safeSeries
    .map(
      (entry) =>
        `${entry.label}: ${categories
          .map((category, index) => `${category} ${entry.values[index] ?? 0}`)
          .join(", ")}.`,
    )
    .join(" ");

  async function downloadPng() {
    if (!svgRef.current || downloadState === "downloading") return;
    setDownloadState("downloading");
    setDownloadError("");
    try {
      await svgToPng(svgRef.current, fileName);
      setDownloadState("done");
    } catch (cause) {
      setDownloadState("error");
      setDownloadError(
        cause instanceof Error ? cause.message : "No fue posible descargar la gráfica.",
      );
    }
  }

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color:var(--line)] bg-white">
      <div className="flex flex-col gap-4 border-b border-[color:var(--line)] p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div>
          <h3 className="text-xl font-extrabold tracking-[-0.025em]">{title}</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[color:var(--muted)]">
            {description}
          </p>
          <p className="mt-3 text-xs font-black uppercase tracking-[0.08em] text-neutral-700">
            {sampleLabel}
          </p>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-[color:var(--muted)]">
            {note} {generatedLabel}.
          </p>
        </div>
        <button
          type="button"
          disabled={downloadState === "downloading"}
          onClick={() => void downloadPng()}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-black px-5 text-sm font-black transition hover:bg-black hover:text-white disabled:cursor-wait disabled:opacity-60"
        >
          {downloadState === "downloading" ? "Generando…" : "Descargar PNG"}
        </button>
      </div>

      <div className="overflow-x-auto p-4 sm:p-5" tabIndex={0}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${chartHeight}`}
          role="img"
          aria-labelledby={`${chartId}-title ${chartId}-description`}
          className="h-auto min-w-[42rem] w-full"
        >
          <title id={`${chartId}-title`}>{title}</title>
          <desc id={`${chartId}-description`}>
            {description} {sampleLabel}. {note} {generatedLabel}. {dataSummary}
          </desc>
          <rect width={VIEWBOX_WIDTH} height={chartHeight} fill="#ffffff" />

          <text
            x="20"
            y="36"
            fill="#171717"
            fontFamily="Arial, sans-serif"
            fontSize="24"
            fontWeight="800"
          >
            {title}
          </text>
          <text
            x="20"
            y="66"
            fill="#404040"
            fontFamily="Arial, sans-serif"
            fontSize="14"
            fontWeight="700"
          >
            {sampleLabel}
          </text>
          <text
            x={VIEWBOX_WIDTH - 20}
            y="66"
            textAnchor="end"
            fill="#525252"
            fontFamily="Arial, sans-serif"
            fontSize="13"
          >
            {generatedLabel}
          </text>
          <text
            x="20"
            y="94"
            fill="#525252"
            fontFamily="Arial, sans-serif"
            fontSize="13"
          >
            {noteLines.map((line, index) => (
              <tspan key={line} x="20" dy={index === 0 ? 0 : 19}>
                {line}
              </tspan>
            ))}
          </text>

          {safeSeries.map((entry, index) => (
            <g
              key={entry.label}
              transform={`translate(${LABEL_WIDTH + index * 220} 138)`}
            >
              <rect width="18" height="18" rx="5" fill={entry.color} />
              <text
                x="27"
                y="14"
                fill="#404040"
                fontFamily="Arial, sans-serif"
                fontSize="15"
                fontWeight="700"
              >
                {entry.label}
              </text>
            </g>
          ))}

          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
            <line
              key={ratio}
              x1={LABEL_WIDTH + ratio * PLOT_WIDTH}
              x2={LABEL_WIDTH + ratio * PLOT_WIDTH}
              y1={TOP_SPACE - 10}
              y2={chartHeight - BOTTOM_SPACE + 4}
              stroke="#e5e5e5"
              strokeWidth="1"
            />
          ))}

          {categories.map((category, categoryIndex) => {
            const rowTop = TOP_SPACE + categoryIndex * CATEGORY_HEIGHT;
            const barsTop = rowTop + 24;
            return (
              <g key={category}>
                <text
                  x="20"
                  y={barsTop + availableBarsHeight / 2 + 5}
                  fill="#171717"
                  fontFamily="Arial, sans-serif"
                  fontSize="16"
                  fontWeight="700"
                >
                  {category}
                </text>
                {safeSeries.map((entry, seriesIndex) => {
                  const value = Math.max(0, entry.values[categoryIndex] ?? 0);
                  const width = (value / maximum) * PLOT_WIDTH;
                  const y = barsTop + seriesIndex * (barHeight + barGap);
                  const valueInside = width > 44;
                  return (
                    <g key={entry.label}>
                      <rect
                        x={LABEL_WIDTH}
                        y={y}
                        width={PLOT_WIDTH}
                        height={barHeight}
                        rx={barHeight / 2}
                        fill="#f1f1f1"
                      />
                      {width > 0 ? (
                        <rect
                          x={LABEL_WIDTH}
                          y={y}
                          width={width}
                          height={barHeight}
                          rx={barHeight / 2}
                          fill={entry.color}
                        />
                      ) : null}
                      <text
                        x={
                          valueInside
                            ? LABEL_WIDTH + width - 10
                            : LABEL_WIDTH + width + 10
                        }
                        y={y + barHeight / 2 + 5}
                        textAnchor={valueInside ? "end" : "start"}
                        fill={valueInside ? "#ffffff" : "#171717"}
                        fontFamily="Arial, sans-serif"
                        fontSize="14"
                        fontWeight="800"
                      >
                        {value}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      {downloadState === "done" ? (
        <p className="px-5 pb-5 text-sm font-bold text-emerald-800" role="status">
          Gráfica descargada en PNG.
        </p>
      ) : downloadState === "error" ? (
        <p className="px-5 pb-5 text-sm font-bold text-rose-800" role="alert">
          {downloadError}
        </p>
      ) : null}
    </article>
  );
}
