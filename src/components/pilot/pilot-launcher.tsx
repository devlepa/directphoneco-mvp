"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PILOT_NOTICE_ACKNOWLEDGEMENT,
  PILOT_NOTICE_ITEMS,
  PILOT_NOTICE_VERSION,
} from "@/config/pilot-notice";

type ParticipantStatus = "available" | "in_progress" | "completed";

type Participant = {
  code: string;
  university: string;
  universityLabel: string;
  status: ParticipantStatus;
};

type ApiError = { error?: { message?: string } };

const statusCopy: Record<ParticipantStatus, string> = {
  available: "Disponible",
  in_progress: "En progreso",
  completed: "Completado",
};

function uuid() {
  return crypto.randomUUID();
}

export function PilotLauncher() {
  const router = useRouter();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selectedCode, setSelectedCode] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmRestart, setConfirmRestart] = useState(false);

  const loadParticipants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/pilot/participants", { cache: "no-store" });
      const payload = (await response.json()) as
        | { data: { participants: Participant[] } }
        | ApiError;
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "error" in payload
            ? payload.error?.message
            : "No fue posible consultar los códigos.",
        );
      }
      setParticipants(payload.data.participants);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No fue posible consultar los códigos del piloto.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadParticipants(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadParticipants]);

  const selected = participants.find((participant) => participant.code === selectedCode);
  const groups = useMemo(
    () =>
      Array.from(new Set(participants.map((participant) => participant.university))).map(
        (university) => ({
          university,
          label:
            participants.find((participant) => participant.university === university)
              ?.universityLabel ?? university,
          participants: participants.filter(
            (participant) => participant.university === university,
          ),
        }),
      ),
    [participants],
  );

  async function startSession(restartIncomplete = false) {
    if (!selected || selected.status === "completed") return;
    if (!accepted) {
      setError("Confirma que leíste el aviso académico y de almacenamiento local.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/pilot/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modality: "pilot",
          participantCode: selected.code,
          clientRequestId: uuid(),
          appVersion: "1.0.0-mvp",
          restartIncomplete,
          noticeAcknowledged: true,
          noticeVersion: PILOT_NOTICE_VERSION,
        }),
      });
      const payload = (await response.json()) as
        | {
            data: {
              session: { id: string };
              recommendation: unknown | null;
            };
          }
        | ApiError;
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "error" in payload
            ? payload.error?.message
            : "No fue posible iniciar el recorrido.",
        );
      }
      const sessionId = encodeURIComponent(payload.data.session.id);
      router.push(
        payload.data.recommendation
          ? `/resultado?session=${sessionId}`
          : `/guia?session=${sessionId}&mode=pilot`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No fue posible iniciar el recorrido del piloto.",
      );
      await loadParticipants();
    } finally {
      setSubmitting(false);
      setConfirmRestart(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
        <section className="lg:sticky lg:top-28">
          <p className="eyebrow">Piloto académico local</p>
          <h1 className="mt-4 font-display text-5xl font-semibold leading-[0.96] tracking-[-0.055em] sm:text-6xl">
            Nueve recorridos, sin datos personales.
          </h1>
          <p className="mt-6 text-lg leading-8 text-[color:var(--muted)]">
            Cada código corresponde a un espacio de participación. No escribas nombres,
            correos, teléfonos, documentos, fotos ni el IMEI completo del equipo.
          </p>
          <div className="mt-7 rounded-3xl border border-[color:var(--line)] bg-white p-6">
            <h2 className="font-extrabold">Antes de comenzar</h2>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-[color:var(--muted)]">
              {PILOT_NOTICE_ITEMS.map((item) => (
                <li key={item}>— {item}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs font-bold text-[color:var(--muted)]">
              Versión del aviso: {PILOT_NOTICE_VERSION}
            </p>
          </div>
          <Link
            href="/guia"
            className="mt-5 inline-flex text-sm font-bold text-[color:var(--muted)] underline decoration-[color:var(--line-strong)] underline-offset-4 hover:text-black"
          >
            Abrir una demostración sin afectar el piloto →
          </Link>
        </section>

        <section className="rounded-[2rem] border border-[color:var(--line)] bg-white p-5 shadow-[0_22px_65px_rgba(0,0,0,0.07)] sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold">Selecciona el código asignado</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                Los intentos incompletos se pueden reanudar o reiniciar de forma explícita.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadParticipants()}
              disabled={loading}
              className="rounded-full border border-[color:var(--line-strong)] px-4 py-2 text-xs font-black disabled:opacity-50"
            >
              Actualizar
            </button>
          </div>

          {loading ? (
            <div className="mt-7 grid gap-4">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-32 animate-pulse rounded-2xl bg-[color:var(--surface)]" />
              ))}
            </div>
          ) : (
            <div className="mt-7 space-y-6">
              {groups.map((group) => (
                <fieldset key={group.university}>
                  <legend className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--muted)]">
                    {group.label}
                  </legend>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
                    {group.participants.map((participant) => {
                      const active = participant.code === selectedCode;
                      const disabled = participant.status === "completed";
                      return (
                        <button
                          key={participant.code}
                          type="button"
                          disabled={disabled}
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedCode(participant.code);
                            setConfirmRestart(false);
                            setError("");
                          }}
                          className={
                            active
                              ? "rounded-2xl border-2 border-black bg-black p-3 text-left text-white sm:p-4"
                              : disabled
                                ? "cursor-not-allowed rounded-2xl border border-[color:var(--line)] bg-[color:var(--surface)] p-3 text-left opacity-65 sm:p-4"
                                : "rounded-2xl border border-[color:var(--line-strong)] p-3 text-left transition hover:-translate-y-0.5 hover:border-black sm:p-4"
                          }
                        >
                          <span className="block text-lg font-black">{participant.code}</span>
                          <span
                            className={`mt-2 block text-xs font-bold ${
                              active ? "text-white/65" : "text-[color:var(--muted)]"
                            }`}
                          >
                            {statusCopy[participant.status]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          <label className="mt-8 flex cursor-pointer items-start gap-3 rounded-2xl bg-[color:var(--surface)] p-4">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-1 size-4 accent-black"
            />
            <span className="text-sm leading-6 text-[color:var(--ink)]/75">
              {PILOT_NOTICE_ACKNOWLEDGEMENT}
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-5 rounded-2xl border border-black bg-white p-4 text-sm font-bold">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={!selected || selected.status === "completed" || submitting}
              onClick={() => void startSession(false)}
              className="min-h-12 rounded-full bg-black px-7 font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting
                ? "Preparando recorrido…"
                : selected?.status === "in_progress"
                  ? "Reanudar recorrido"
                  : "Comenzar recorrido"}
            </button>
            {selected?.status === "in_progress" && !confirmRestart && (
              <button
                type="button"
                onClick={() => setConfirmRestart(true)}
                className="min-h-12 rounded-full border border-[color:var(--line-strong)] px-6 text-sm font-bold"
              >
                Reiniciar intento incompleto
              </button>
            )}
          </div>

          {confirmRestart && (
            <div className="mt-5 rounded-2xl border border-black p-5">
              <p className="text-sm leading-6">
                Se cerrará el intento incompleto de <strong>{selectedCode}</strong> y se
                creará uno nuevo. Ningún recorrido completado puede reiniciarse.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void startSession(true)}
                  className="rounded-full bg-black px-5 py-2.5 text-sm font-black text-white"
                >
                  Confirmar reinicio
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestart(false)}
                  className="rounded-full border border-[color:var(--line-strong)] px-5 py-2.5 text-sm font-bold"
                >
                  Conservar intento
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
