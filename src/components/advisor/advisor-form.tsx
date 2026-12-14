"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { currentIPhoneModels } from "@/data/catalog";
import type {
  ConditionPreference,
  CustomerObjective,
  CustomerPriority,
  CustomerUrgency,
  PrimaryUse,
} from "@/domain/customer-profile";
import type { BodyCondition, DeviceFailure } from "@/domain/device";
import { advisorInputSchema } from "@/features/advisor/advisor.schema";
import { hasCommonContactOrIdentifierPattern } from "@/lib/privacy";
import {
  formatBudgetInput,
  parseBudgetInput,
  requiresCurrentIphone,
} from "@/lib/advisor-form-state";

type Operation = "WORKING" | "PARTIAL" | "NOT_WORKING" | "UNKNOWN";
type GeneralCondition = "GOOD" | "WORN" | "DAMAGED" | "UNKNOWN";
type SaveState = "idle" | "saving" | "saved" | "error";

type FieldErrors = {
  budget?: string;
  device?: string;
  model?: string;
  storage?: string;
  battery?: string;
  state?: string;
  failures?: string;
};

type FormState = {
  sessionId: string;
  objective: CustomerObjective | "";
  devicePurpose: string;
  budgetCop: string;
  primaryUse: PrimaryUse | "";
  conditionPreference: ConditionPreference | "";
  priority: CustomerPriority | "";
  urgency: CustomerUrgency | "";
  hasCurrentDevice: boolean | null;
  model: string;
  storageGb: string;
  batteryHealth: string;
  physicalCondition: BodyCondition;
  deviceOperation: Operation;
  generalCondition: GeneralCondition;
  knownFailures: DeviceFailure[];
};

type ProgressResponses = {
  routeRequested?: CustomerObjective;
  devicePurpose?: string;
  budgetCop?: number;
  primaryUse?: PrimaryUse;
  priority?: CustomerPriority;
  urgency?: "IMMEDIATE" | "SOON" | "FLEXIBLE" | "EXPLORING";
  conditionPreference?: "NEW" | "CERTIFIED_USED" | "INDIFFERENT";
  hasCurrentIphone?: boolean | null;
  currentModel?: string | null;
  currentStorageGb?: number | null;
  physicalCondition?: BodyCondition | null;
  batteryDeclared?: number | null;
  declaredProblems?: DeviceFailure[];
  deviceOperation?: Operation | null;
  generalCondition?: GeneralCondition | null;
  schemaVersion: string;
};

type SessionProgress = {
  session: {
    id: string;
    modality: "pilot" | "demo" | "test";
    state: "started" | "in_progress" | "completed" | "error";
    participant: { code: string; universityLabel: string } | null;
  };
  responses: ProgressResponses | null;
};

const emptyForm: FormState = {
  sessionId: "",
  objective: "",
  devicePurpose: "",
  budgetCop: "",
  primaryUse: "",
  conditionPreference: "",
  priority: "",
  urgency: "",
  hasCurrentDevice: null,
  model: "",
  storageGb: "",
  batteryHealth: "",
  physicalCondition: "UNKNOWN",
  deviceOperation: "UNKNOWN",
  generalCondition: "UNKNOWN",
  knownFailures: [],
};

const inputClass =
  "mt-2 min-h-12 w-full rounded-2xl border border-[color:var(--line-strong)] bg-white px-4 text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)] focus:ring-4 focus:ring-[color:var(--accent)]/10";

const objectiveOptions: Array<{
  value: CustomerObjective;
  title: string;
  description: string;
  icon: string;
}> = [
  {
    value: "BUY",
    title: "Comprar un iPhone",
    description: "Comparar una referencia nueva o usada según mi contexto.",
    icon: "◎",
  },
  {
    value: "REPAIR",
    title: "Reparar mi iPhone",
    description: "Revisar si conservar mi equipo merece una valoración técnica.",
    icon: "◇",
  },
  {
    value: "TRADE_IN",
    title: "Entregarlo como parte de pago",
    description: "Evaluar una retoma sin asumir un bono ni aceptación automática.",
    icon: "↗",
  },
  {
    value: "UNSURE",
    title: "No sé qué me conviene",
    description: "Comparar las cuatro rutas antes de decidir.",
    icon: "?",
  },
];

const useOptions: Array<{ value: PrimaryUse; label: string }> = [
  { value: "STUDY", label: "Estudio" },
  { value: "WORK", label: "Productividad" },
  { value: "CAMERA", label: "Foto y video" },
  { value: "BASIC", label: "Redes y uso diario" },
  { value: "GAMING", label: "Entretenimiento" },
  { value: "OTHER", label: "Otro" },
];

const failureOptions: Array<{ value: DeviceFailure; label: string }> = [
  { value: "BATTERY", label: "Batería" },
  { value: "SCREEN", label: "Pantalla" },
  { value: "CAMERA", label: "Cámaras" },
  { value: "CHARGING", label: "Carga" },
  { value: "OTHER", label: "Otra falla" },
];

const objectiveLabels: Record<CustomerObjective, string> = {
  BUY: "Comprar un iPhone",
  REPAIR: "Reparar mi iPhone",
  TRADE_IN: "Entregarlo como parte de pago",
  UNSURE: "Comparar las cuatro rutas",
};

const preferenceLabels: Record<ConditionPreference, string> = {
  NEW: "Nuevo",
  USED: "Usado con revisión pendiente",
  EITHER: "Indistinto",
};

function uuid() {
  return crypto.randomUUID();
}

function errorMessage(payload: unknown, fallback: string) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    payload.error &&
    typeof payload.error === "object" &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return fallback;
}

class FormApiError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: FieldErrors,
  ) {
    super(message);
  }
}

function apiFieldErrors(payload: unknown): FieldErrors {
  if (
    !payload ||
    typeof payload !== "object" ||
    !("error" in payload) ||
    !payload.error ||
    typeof payload.error !== "object" ||
    !("fields" in payload.error) ||
    !payload.error.fields ||
    typeof payload.error.fields !== "object"
  ) {
    return {};
  }

  const fieldErrors: FieldErrors = {};
  for (const [path, messages] of Object.entries(payload.error.fields)) {
    if (!Array.isArray(messages)) continue;
    const message = messages.find((item) => typeof item === "string");
    if (!message) continue;
    if (path.includes("budgetCop")) fieldErrors.budget = message;
    else if (
      path.includes("currentModel") ||
      (path.includes("currentDevice") && path.endsWith(".model"))
    ) {
      fieldErrors.model = message;
    }
    else if (path.includes("currentStorageGb") || path.includes("storageGb")) {
      fieldErrors.storage = message;
    } else if (path.includes("battery")) fieldErrors.battery = message;
    else if (
      path.includes("hasCurrentIphone") ||
      path.includes("currentDevice")
    ) {
      fieldErrors.device = message;
    }
  }
  return fieldErrors;
}

function persistedUrgency(value: CustomerUrgency | "") {
  if (value === "TODAY") return "IMMEDIATE" as const;
  if (value === "THIS_WEEK") return "SOON" as const;
  if (value === "THIS_MONTH") return "FLEXIBLE" as const;
  if (value === "EXPLORING") return "EXPLORING" as const;
  return undefined;
}

function formUrgency(value: ProgressResponses["urgency"]): CustomerUrgency | "" {
  if (value === "IMMEDIATE") return "TODAY";
  if (value === "SOON") return "THIS_WEEK";
  if (value === "FLEXIBLE") return "THIS_MONTH";
  if (value === "EXPLORING") return "EXPLORING";
  return "";
}

function persistedPreference(value: ConditionPreference | "") {
  if (value === "NEW") return "NEW" as const;
  if (value === "USED") return "CERTIFIED_USED" as const;
  if (value === "EITHER") return "INDIFFERENT" as const;
  return undefined;
}

function formPreference(
  value: ProgressResponses["conditionPreference"],
): ConditionPreference | "" {
  if (value === "NEW") return "NEW";
  if (value === "CERTIFIED_USED") return "USED";
  if (value === "INDIFFERENT") return "EITHER";
  return "";
}

function toResponses(form: FormState): ProgressResponses {
  const budget = parseBudgetInput(form.budgetCop);
  const battery = Number(form.batteryHealth);
  const storage = Number(form.storageGb);
  const urgency = persistedUrgency(form.urgency);
  const preference = persistedPreference(form.conditionPreference);

  return {
    ...(form.objective ? { routeRequested: form.objective } : {}),
    ...(form.devicePurpose.trim() ? { devicePurpose: form.devicePurpose.trim() } : {}),
    ...(Number.isInteger(budget) && budget > 0 ? { budgetCop: budget } : {}),
    ...(form.primaryUse ? { primaryUse: form.primaryUse } : {}),
    ...(form.priority ? { priority: form.priority } : {}),
    ...(urgency ? { urgency } : {}),
    ...(preference ? { conditionPreference: preference } : {}),
    ...(form.hasCurrentDevice === null
      ? {}
      : {
          hasCurrentIphone: form.hasCurrentDevice,
          ...(form.hasCurrentDevice
            ? {
                currentModel:
                  form.model === "UNKNOWN" ? "Modelo no identificado" : form.model || null,
                currentStorageGb:
                  form.storageGb === "UNKNOWN"
                    ? null
                    : Number.isInteger(storage) && storage > 0
                      ? storage
                      : null,
                physicalCondition: form.physicalCondition,
                batteryDeclared:
                  form.batteryHealth === "" || !Number.isInteger(battery)
                    ? null
                    : battery,
                declaredProblems: form.knownFailures,
                deviceOperation: form.deviceOperation,
                generalCondition: form.generalCondition,
              }
            : {
                currentModel: null,
                currentStorageGb: null,
                physicalCondition: null,
                batteryDeclared: null,
                declaredProblems: [],
                deviceOperation: null,
                generalCondition: null,
              }),
        }),
    schemaVersion: "1.0.0",
  };
}

function hydrateForm(sessionId: string, responses: ProgressResponses | null): FormState {
  if (!responses) return { ...emptyForm, sessionId };
  return {
    ...emptyForm,
    sessionId,
    objective: responses.routeRequested ?? "",
    devicePurpose: responses.devicePurpose ?? "",
    budgetCop:
      responses.budgetCop === undefined
        ? ""
        : formatBudgetInput(responses.budgetCop.toString()),
    primaryUse: responses.primaryUse ?? "",
    priority: responses.priority ?? "",
    urgency: formUrgency(responses.urgency),
    conditionPreference: formPreference(responses.conditionPreference),
    hasCurrentDevice: responses.hasCurrentIphone ?? null,
    model:
      responses.currentModel === "Modelo no identificado"
        ? "UNKNOWN"
        : (responses.currentModel ?? ""),
    storageGb:
      responses.hasCurrentIphone && responses.currentStorageGb === null
        ? "UNKNOWN"
        : (responses.currentStorageGb?.toString() ?? ""),
    batteryHealth: responses.batteryDeclared?.toString() ?? "",
    physicalCondition: responses.physicalCondition ?? "UNKNOWN",
    deviceOperation: responses.deviceOperation ?? "UNKNOWN",
    generalCondition: responses.generalCondition ?? "UNKNOWN",
    knownFailures: responses.declaredProblems ?? [],
  };
}

function resumeStep(responses: ProgressResponses | null): number {
  if (!responses?.routeRequested || !responses.devicePurpose) return 1;
  if (
    !responses.budgetCop ||
    !responses.primaryUse ||
    !responses.priority ||
    !responses.urgency ||
    !responses.conditionPreference
  ) {
    return 2;
  }
  if (
    responses.hasCurrentIphone === undefined ||
    responses.hasCurrentIphone === null ||
    (responses.hasCurrentIphone &&
      (!("currentModel" in responses) || !("currentStorageGb" in responses)))
  ) {
    return 3;
  }
  return 4;
}

async function persistProgress(sessionId: string, responses: ProgressResponses) {
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/progress`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ responses, idempotencyKey: uuid() }),
  });
  const payload = (await response.json()) as unknown;
  if (!response.ok) {
    throw new FormApiError(
      errorMessage(payload, "No fue posible guardar el avance."),
      apiFieldErrors(payload),
    );
  }
}

async function recordEvent(
  sessionId: string,
  type: "ROUTE_SELECTED" | "INFORMATION_CONFIRMED",
  stage: "NEEDS" | "CONFIRMATION",
  data: Record<string, string>,
) {
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, stage, data, idempotencyKey: uuid() }),
  });
  const payload = (await response.json()) as unknown;
  if (!response.ok) {
    throw new Error(errorMessage(payload, "No fue posible registrar el avance."));
  }
}

function ChoiceButton({
  active,
  title,
  description,
  icon,
  onClick,
}: {
  active: boolean;
  title: string;
  description?: string;
  icon?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? "flex min-h-20 w-full items-start gap-4 rounded-2xl border-2 border-black bg-black p-4 text-left text-white shadow-[0_10px_30px_rgba(0,0,0,0.12)]"
          : "flex min-h-20 w-full items-start gap-4 rounded-2xl border border-[color:var(--line-strong)] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[color:var(--accent)]"
      }
    >
      {icon ? (
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl text-lg font-black ${
            active ? "bg-white text-black" : "bg-[color:var(--surface)]"
          }`}
          aria-hidden="true"
        >
          {icon}
        </span>
      ) : null}
      <span>
        <span className="block font-extrabold">{title}</span>
        {description ? (
          <span
            className={`mt-1 block text-sm leading-6 ${
              active ? "text-white/65" : "text-[color:var(--muted)]"
            }`}
          >
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export function AdvisorForm() {
  const searchParams = useSearchParams();
  const requestedSession = searchParams.get("session");
  const product = searchParams.get("product") ?? undefined;

  // Cache Components keeps inactive routes inside React Activity. Scope the
  // whole wizard by session so a new participant can never inherit a prior
  // participant's form state when /guia becomes visible again.
  return (
    <SessionAdvisorForm
      key={`${requestedSession ?? "demo"}:${product ?? ""}`}
      requestedSession={requestedSession}
      product={product}
    />
  );
}

function SessionAdvisorForm({
  requestedSession,
  product,
}: {
  requestedSession: string | null;
  product?: string;
}) {
  const router = useRouter();
  const initialization = useRef<
    Promise<{
      progress: SessionProgress;
    }> | null
  >(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [session, setSession] = useState<SessionProgress["session"] | null>(null);
  const [preferredProductId, setPreferredProductId] = useState<string>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!initialization.current) {
      initialization.current = (async () => {
        const response = requestedSession
          ? await fetch(`/api/sessions/${encodeURIComponent(requestedSession)}`, {
              cache: "no-store",
            })
          : await fetch("/api/pilot/sessions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                modality: "demo",
                clientRequestId: uuid(),
                appVersion: "1.0.0-mvp",
              }),
            });
        const payload = (await response.json()) as
          | { data: SessionProgress }
          | { error?: { message?: string } };
        if (!response.ok || !("data" in payload)) {
          throw new Error(errorMessage(payload, "No fue posible preparar la sesión."));
        }
        if (payload.data.session.state === "error") {
          throw new Error("La sesión está cerrada. Inicia un recorrido nuevo.");
        }
        return { progress: payload.data };
      })();
    }

    let active = true;
    void initialization.current
      .then(({ progress }) => {
        if (!active) return;
        setPreferredProductId(product);
        setSession(progress.session);
        setForm(hydrateForm(progress.session.id, progress.responses));
        setStep(resumeStep(progress.responses));
        if (!requestedSession) {
          const next = new URLSearchParams({
            session: progress.session.id,
            mode: "demo",
          });
          if (product) next.set("product", product);
          window.history.replaceState(null, "", `/guia?${next.toString()}`);
        }
        setReady(true);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "No fue posible abrir la guía.");
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, [product, requestedSession]);

  useEffect(() => {
    if (!ready || !form.sessionId || !session || session.state === "completed") return;
    const stateTimeout = window.setTimeout(() => setSaveState("saving"), 0);
    const timeout = window.setTimeout(() => {
      void persistProgress(form.sessionId, toResponses(form))
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("error"));
    }, 650);
    return () => {
      window.clearTimeout(stateTimeout);
      window.clearTimeout(timeout);
    };
  }, [form, ready, session]);

  useEffect(() => {
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (saveState !== "saving") return;
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [saveState]);

  async function returnToPilot() {
    setSaveState("saving");
    setError("");
    try {
      await persistProgress(form.sessionId, toResponses(form));
      setSaveState("saved");
      router.push("/piloto");
    } catch (cause) {
      setSaveState("error");
      setError(cause instanceof Error ? cause.message : "No pudimos guardar antes de salir.");
    }
  }

  function selectObjective(objective: CustomerObjective) {
    setForm((current) => ({
      ...current,
      objective,
      hasCurrentDevice: current.hasCurrentDevice,
    }));
    setError("");
    setFieldErrors({});
  }

  function changeObjective(objective: CustomerObjective) {
    setForm((current) => ({ ...current, objective }));
    setError("");
    setFieldErrors({});
  }

  function selectHasCurrentDevice(value: boolean) {
    setForm((current) => ({
      ...current,
      hasCurrentDevice: value,
      ...(value
        ? {}
        : {
            model: "",
            storageGb: "",
            batteryHealth: "",
            physicalCondition: "UNKNOWN" as const,
            deviceOperation: "UNKNOWN" as const,
            generalCondition: "UNKNOWN" as const,
            knownFailures: [],
          }),
    }));
    setFieldErrors(
      !value && requiresCurrentIphone(form.objective || "UNSURE")
        ? {
            device:
              form.objective === "REPAIR"
                ? "La reparación requiere un iPhone actual. Cambia el objetivo si no tienes uno."
                : "La retoma requiere un iPhone actual. Cambia el objetivo si no tienes uno.",
          }
        : {},
    );
    setError("");
  }

  function validateStep() {
    setFieldErrors({});
    setError("");
    if (step === 1) {
      if (!form.objective) {
        setError("Selecciona la necesidad que mejor te describe.");
        return false;
      }
      if (form.devicePurpose.trim().length < 3) {
        setError("Cuéntanos brevemente para qué usarás el equipo.");
        return false;
      }
      if (hasCommonContactOrIdentifierPattern(form.devicePurpose)) {
        setError("Describe la necesidad sin correo, teléfono, enlace, documento ni IMEI.");
        return false;
      }
    }
    if (step === 2) {
      const budget = parseBudgetInput(form.budgetCop);
      if (!Number.isInteger(budget) || budget <= 0) {
        setFieldErrors({ budget: "Ingresa un presupuesto mayor que cero." });
        return false;
      }
      if (budget > 30_000_000) {
        setFieldErrors({
          budget: "El presupuesto máximo permitido es $30.000.000.",
        });
        return false;
      }
      if (!form.primaryUse || !form.priority || !form.urgency || !form.conditionPreference) {
        setError("Completa el uso, la prioridad, la urgencia y la preferencia.");
        return false;
      }
    }
    if (step === 3) {
      if (form.hasCurrentDevice === null) {
        setFieldErrors({ device: "Indica si actualmente tienes un iPhone." });
        return false;
      }
      if (requiresCurrentIphone(form.objective || "UNSURE") && !form.hasCurrentDevice) {
        setFieldErrors({
          device:
            form.objective === "REPAIR"
              ? "La reparación requiere un iPhone actual. Cambia el objetivo si no tienes uno."
              : "La retoma requiere un iPhone actual. Cambia el objetivo si no tienes uno.",
        });
        return false;
      }
      if (form.hasCurrentDevice === true && (!form.model || !form.storageGb)) {
        setFieldErrors({
          model: !form.model ? "Selecciona el modelo, o indica que no lo conoces." : undefined,
          storage: !form.storageGb
            ? "Selecciona la capacidad, o indica que no la conoces."
            : undefined,
        });
        return false;
      }
      const battery = parseBudgetInput(form.batteryHealth);
      if (
        form.batteryHealth !== "" &&
        (!Number.isInteger(battery) || battery < 0 || battery > 100)
      ) {
        setFieldErrors({
          battery: "La batería debe ser un entero entre 0 y 100, o quedar vacía.",
        });
        return false;
      }
      if (
        form.hasCurrentDevice &&
        (form.objective === "REPAIR" || form.objective === "TRADE_IN") &&
        (form.physicalCondition === "UNKNOWN" ||
          form.deviceOperation === "UNKNOWN" ||
          form.generalCondition === "UNKNOWN")
      ) {
        setFieldErrors({
          state:
            "Declara el estado físico, el funcionamiento y la condición general del equipo.",
        });
        return false;
      }
      if (
        form.hasCurrentDevice &&
        form.objective === "REPAIR" &&
        form.knownFailures.length === 0
      ) {
        setFieldErrors({
          failures: "Selecciona al menos una falla relevante para evaluar la reparación.",
        });
        return false;
      }
    }
    return true;
  }

  async function nextStep() {
    if (!validateStep()) return;
    try {
      await persistProgress(form.sessionId, toResponses(form));
      if (step === 1 && form.objective) {
        await recordEvent(form.sessionId, "ROUTE_SELECTED", "NEEDS", {
          requestedRoute: form.objective,
        });
      }
      setSaveState("saved");
      setError("");
      setStep((value) => Math.min(4, value + 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      setSaveState("error");
      if (
        cause instanceof FormApiError &&
        Object.keys(cause.fieldErrors).length > 0
      ) {
        setFieldErrors(cause.fieldErrors);
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : "No pudimos guardar el avance.",
        );
      }
    }
  }

  function previousStep() {
    setError("");
    setStep((value) => Math.max(1, value - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleFailure(failure: DeviceFailure) {
    setForm((current) => ({
      ...current,
      knownFailures: current.knownFailures.includes(failure)
        ? current.knownFailures.filter((item) => item !== failure)
        : [...current.knownFailures, failure],
    }));
  }

  async function submit() {
    setSubmitting(true);
    setError("");
    const functionality =
      form.deviceOperation === "WORKING"
        ? "FUNCTIONAL"
        : form.deviceOperation === "NOT_WORKING"
          ? "NOT_FUNCTIONAL"
          : form.deviceOperation;
    const overallCondition =
      form.generalCondition === "WORN"
        ? "FAIR"
        : form.generalCondition === "DAMAGED"
          ? "POOR"
          : form.generalCondition;
    const rawInput = {
      profile: {
        sessionId: form.sessionId,
        objective: form.objective,
        budgetCop: parseBudgetInput(form.budgetCop),
        primaryUse: form.primaryUse,
        conditionPreference: form.conditionPreference,
        preferredProductId,
        priority: form.priority,
        urgency: form.urgency,
      },
      currentDevice: form.hasCurrentDevice === true
        ? {
            model: form.model === "UNKNOWN" ? "Modelo no identificado" : form.model,
            storageGb: form.storageGb === "UNKNOWN" ? null : Number(form.storageGb),
            batteryHealth:
              form.batteryHealth === "" ? undefined : Number(form.batteryHealth),
            screenCondition: form.knownFailures.includes("SCREEN")
              ? "DAMAGED"
              : form.physicalCondition === "GOOD"
                ? "GOOD"
                : "UNKNOWN",
            cameraCondition: form.knownFailures.includes("CAMERA")
              ? "DAMAGED"
              : form.physicalCondition === "GOOD"
                ? "GOOD"
                : "UNKNOWN",
            bodyCondition: form.physicalCondition,
            knownFailures: form.knownFailures,
            previousRepairs: null,
            functionality,
            overallCondition,
            requiresTechnicalInspection: true,
          }
        : undefined,
    };
    const parsed = advisorInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa las respuestas ingresadas.");
      setSubmitting(false);
      return;
    }

    try {
      const responses = toResponses(form);
      await persistProgress(form.sessionId, responses);
      await recordEvent(form.sessionId, "INFORMATION_CONFIRMED", "CONFIRMATION", {});
      const response = await fetch(
        `/api/sessions/${encodeURIComponent(form.sessionId)}/recommendation`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: parsed.data, responses, idempotencyKey: uuid() }),
        },
      );
      const payload = (await response.json()) as unknown;
      if (!response.ok) {
        throw new FormApiError(
          errorMessage(payload, "No fue posible generar una recomendación segura."),
          apiFieldErrors(payload),
        );
      }
      router.push(`/resultado?session=${encodeURIComponent(form.sessionId)}`);
    } catch (cause) {
      if (
        cause instanceof FormApiError &&
        Object.keys(cause.fieldErrors).length > 0
      ) {
        setFieldErrors(cause.fieldErrors);
        if (cause.fieldErrors.budget) setStep(2);
        else setStep(3);
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : "No pudimos generar la recomendación. Inténtalo de nuevo.",
        );
      }
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-5xl px-5 py-16 sm:px-8">
        <div className="h-[36rem] animate-pulse rounded-[2rem] bg-white/70" />
      </div>
    );
  }

  if (!form.sessionId) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 items-center px-5 py-20 sm:px-8">
        <div className="w-full rounded-[2rem] border border-[color:var(--line)] bg-white p-8 text-center">
          <h1 className="font-display text-4xl font-semibold">No pudimos abrir la guía.</h1>
          <p className="mt-4 text-[color:var(--muted)]">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-7 rounded-full bg-black px-7 py-3 font-extrabold text-white"
          >
            Reintentar esta sesión
          </button>
          <Link
            href="/piloto"
            className="mt-4 block text-sm font-bold text-[color:var(--muted)] underline underline-offset-4"
          >
            Volver a los códigos del piloto
          </Link>
        </div>
      </div>
    );
  }

  const participant = session?.participant
    ? `${session.participant.code} · ${session.participant.universityLabel}`
    : "Demostración local";

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-12 sm:px-8 lg:py-16">
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Guía de decisión · {participant}</p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
            Construyamos una ruta explicable.
          </h1>
          <p className="mt-3 text-sm text-[color:var(--muted)]" aria-live="polite">
            {saveState === "saving"
              ? "Guardando avance en la base local…"
              : saveState === "saved"
                ? "Avance guardado en la base local."
                : saveState === "error"
                  ? "Hay cambios pendientes de guardar."
                  : "La sesión no solicita datos personales."}
          </p>
        </div>
        {session?.modality === "pilot" ? (
          <button
            type="button"
            onClick={() => void returnToPilot()}
            disabled={submitting || saveState === "saving"}
            className="self-start text-sm font-bold text-[color:var(--muted)] underline underline-offset-4 disabled:opacity-50 sm:self-auto"
          >
            Guardar y volver a códigos
          </button>
        ) : (
          <Link
            href="/guia"
            className="self-start text-sm font-bold text-[color:var(--muted)] underline underline-offset-4 sm:self-auto"
          >
            Empezar otra sesión
          </Link>
        )}
      </header>

      <div className="mb-6">
        <div className="flex justify-between text-xs font-black uppercase tracking-[0.14em] text-[color:var(--muted)]">
          <span>Paso {step} de 4</span>
          <span>{step * 25} %</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[color:var(--line)]">
          <div
            className="h-full rounded-full bg-[color:var(--accent)] transition-[width]"
            style={{ width: `${step * 25}%` }}
          />
        </div>
      </div>

      <section className="rounded-[2rem] border border-[color:var(--line)] bg-white p-5 shadow-[0_22px_65px_rgba(0,0,0,0.07)] sm:p-9">
        {step === 1 ? (
          <div>
            <p className="text-sm font-bold text-[color:var(--accent)]">A · Necesidad</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em]">
              ¿Qué necesitas resolver?
            </h2>
            <p className="mt-3 text-[color:var(--muted)]">
              Tu intención orienta la comparación; el motor evaluará las cuatro rutas.
            </p>
            <div className="mt-8 grid gap-3 md:grid-cols-2">
              {objectiveOptions.map((option) => (
                <ChoiceButton
                  key={option.value}
                  {...option}
                  active={form.objective === option.value}
                  onClick={() => selectObjective(option.value)}
                />
              ))}
            </div>
            <label className="mt-7 block">
              <span className="font-bold">¿Para qué necesitas principalmente el equipo?</span>
              <span className="ml-2 text-sm text-[color:var(--muted)]">sin datos personales</span>
              <input
                className={inputClass}
                maxLength={120}
                placeholder="Ejemplo: estudiar, trabajar y comunicarme"
                value={form.devicePurpose}
                onChange={(event) =>
                  setForm((current) => ({ ...current, devicePurpose: event.target.value }))
                }
              />
            </label>
          </div>
        ) : null}

        {step === 2 ? (
          <div>
            <p className="text-sm font-bold text-[color:var(--accent)]">
              B · Presupuesto y preferencias
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em]">
              ¿Qué debe respetar la orientación?
            </h2>
            <div className="mt-8 grid gap-7 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="font-bold">Presupuesto máximo</span>
                <span className="ml-2 text-sm text-[color:var(--muted)]">COP</span>
                <input
                  className={inputClass}
                  type="text"
                  inputMode="numeric"
                  placeholder="Ejemplo: $1.800.000"
                  value={form.budgetCop}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      budgetCop: formatBudgetInput(event.target.value),
                    }));
                    setFieldErrors((current) => ({ ...current, budget: undefined }));
                  }}
                />
                {fieldErrors.budget ? (
                  <p className="mt-2 text-sm font-bold text-rose-700">
                    {fieldErrors.budget}
                  </p>
                ) : null}
              </label>
              <fieldset className="md:col-span-2">
                <legend className="font-bold">Uso principal</legend>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {useOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={form.primaryUse === option.value}
                      onClick={() =>
                        setForm((current) => ({ ...current, primaryUse: option.value }))
                      }
                      className={`min-h-12 rounded-xl px-3 text-sm font-bold ${
                        form.primaryUse === option.value
                          ? "border-2 border-[color:var(--accent)] bg-[color:var(--accent)] text-white"
                          : "border border-[color:var(--line-strong)] hover:border-[color:var(--accent)]"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                <span className="font-bold">Atributo prioritario</span>
                <select
                  className={inputClass}
                  value={form.priority}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      priority: event.target.value as CustomerPriority | "",
                    }))
                  }
                >
                  <option value="">Selecciona</option>
                  <option value="PRICE">Precio</option>
                  <option value="WARRANTY">Garantía</option>
                  <option value="PERFORMANCE">Rendimiento</option>
                  <option value="CAMERA">Cámara</option>
                  <option value="LONGEVITY">Vida útil</option>
                </select>
              </label>
              <label>
                <span className="font-bold">Urgencia</span>
                <select
                  className={inputClass}
                  value={form.urgency}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      urgency: event.target.value as CustomerUrgency | "",
                    }))
                  }
                >
                  <option value="">Selecciona</option>
                  <option value="TODAY">Inmediata</option>
                  <option value="THIS_WEEK">Próxima</option>
                  <option value="THIS_MONTH">Flexible</option>
                  <option value="EXPLORING">Solo explorando</option>
                </select>
              </label>
              <fieldset className="md:col-span-2">
                <legend className="font-bold">Preferencia de condición</legend>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      ["NEW", "Nuevo", "Solo con una oferta validada."],
                      ["USED", "Usado", "Acepto inspección pendiente."],
                      ["EITHER", "Indistinto", "Comparar ambas condiciones."],
                    ] as const
                  ).map(([value, title, description]) => (
                    <ChoiceButton
                      key={value}
                      active={form.conditionPreference === value}
                      title={title}
                      description={description}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          conditionPreference: value,
                        }))
                      }
                    />
                  ))}
                </div>
              </fieldset>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div>
            <p className="text-sm font-bold text-[color:var(--accent)]">C · Equipo actual</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em]">
              {form.objective === "REPAIR"
                ? "¿Actualmente tienes el iPhone que quieres reparar?"
                : form.objective === "TRADE_IN"
                  ? "¿Actualmente tienes el iPhone que quieres entregar?"
                  : "¿Actualmente tienes un iPhone?"}
            </h2>
            <p className="mt-3 text-[color:var(--muted)]">
              Todo estado es declarado; no equivale a diagnóstico ni verificación de IMEI.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <ChoiceButton
                active={form.hasCurrentDevice === true}
                title="Sí, tengo un iPhone"
                onClick={() => selectHasCurrentDevice(true)}
              />
              <ChoiceButton
                active={form.hasCurrentDevice === false}
                title="No, actualmente no tengo un iPhone"
                onClick={() => selectHasCurrentDevice(false)}
              />
            </div>
            {fieldErrors.device ? (
              <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-bold leading-6 text-rose-950">
                <p>{fieldErrors.device}</p>
                {requiresCurrentIphone(form.objective || "UNSURE") ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => changeObjective("BUY")}
                      className="rounded-full bg-black px-5 py-3 text-white"
                    >
                      Cambiar a comprar
                    </button>
                    <button
                      type="button"
                      onClick={() => changeObjective("UNSURE")}
                      className="rounded-full border border-black px-5 py-3"
                    >
                      Comparar opciones
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {form.hasCurrentDevice === true ? (
              <div className="mt-8 grid gap-6 border-t border-[color:var(--line)] pt-8 md:grid-cols-2">
                <label>
                  <span className="font-bold">Modelo declarado</span>
                  <select
                    className={inputClass}
                    value={form.model}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, model: event.target.value }))
                    }
                  >
                    <option value="">Selecciona</option>
                    {currentIPhoneModels.map((model) => (
                      <option key={model}>{model}</option>
                    ))}
                    <option value="UNKNOWN">Otro / no sé el modelo</option>
                  </select>
                  {fieldErrors.model ? (
                    <p className="mt-2 text-sm font-bold text-rose-700">
                      {fieldErrors.model}
                    </p>
                  ) : null}
                </label>
                <label>
                  <span className="font-bold">Capacidad declarada</span>
                  <select
                    className={inputClass}
                    value={form.storageGb}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, storageGb: event.target.value }))
                    }
                  >
                    <option value="">Selecciona</option>
                    {[32, 64, 128, 256, 512, 1024, 2048].map((storage) => (
                      <option key={storage} value={storage}>
                        {storage === 1024 ? "1 TB" : storage === 2048 ? "2 TB" : `${storage} GB`}
                      </option>
                    ))}
                    <option value="UNKNOWN">No conozco la capacidad</option>
                  </select>
                  {fieldErrors.storage ? (
                    <p className="mt-2 text-sm font-bold text-rose-700">
                      {fieldErrors.storage}
                    </p>
                  ) : null}
                </label>
                <label>
                  <span className="font-bold">Batería declarada</span>
                  <span className="ml-2 text-sm text-[color:var(--muted)]">opcional, 0–100 %</span>
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Vacío si no la conoces"
                    value={form.batteryHealth}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, batteryHealth: event.target.value }))
                    }
                  />
                  {fieldErrors.battery ? (
                    <p className="mt-2 text-sm font-bold text-rose-700">
                      {fieldErrors.battery}
                    </p>
                  ) : null}
                </label>
                <label>
                  <span className="font-bold">Condición física</span>
                  <select
                    className={inputClass}
                    value={form.physicalCondition}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        physicalCondition: event.target.value as BodyCondition,
                      }))
                    }
                  >
                    <option value="UNKNOWN">No la conozco</option>
                    <option value="GOOD">Buena</option>
                    <option value="WORN">Con desgaste</option>
                    <option value="DAMAGED">Con daño visible</option>
                  </select>
                </label>
                <label>
                  <span className="font-bold">Funcionamiento</span>
                  <select
                    className={inputClass}
                    value={form.deviceOperation}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        deviceOperation: event.target.value as Operation,
                      }))
                    }
                  >
                    <option value="UNKNOWN">No lo sé</option>
                    <option value="WORKING">Funciona</option>
                    <option value="PARTIAL">Funciona parcialmente</option>
                    <option value="NOT_WORKING">No funciona</option>
                  </select>
                </label>
                <label>
                  <span className="font-bold">Estado general</span>
                  <select
                    className={inputClass}
                    value={form.generalCondition}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        generalCondition: event.target.value as GeneralCondition,
                      }))
                    }
                  >
                    <option value="UNKNOWN">No lo sé</option>
                    <option value="GOOD">Bueno</option>
                    <option value="WORN">Con desgaste</option>
                    <option value="DAMAGED">Dañado</option>
                  </select>
                </label>
                <fieldset className="md:col-span-2">
                  <legend className="font-bold">Fallas declaradas</legend>
                  <p className="mt-1 text-sm text-[color:var(--muted)]">
                    {form.objective === "REPAIR"
                      ? "Selecciona al menos una falla relevante."
                      : "Déjalas sin marcar si no las conoces."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {failureOptions.map((failure) => {
                      const active = form.knownFailures.includes(failure.value);
                      return (
                        <button
                          key={failure.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleFailure(failure.value)}
                          className={`rounded-full px-5 py-3 text-sm font-bold ${
                            active
                              ? "bg-black text-white"
                              : "border border-[color:var(--line-strong)] hover:border-black"
                          }`}
                        >
                          {failure.label}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.failures ? (
                    <p className="mt-2 text-sm font-bold text-rose-700">
                      {fieldErrors.failures}
                    </p>
                  ) : null}
                </fieldset>
                {fieldErrors.state ? (
                  <p className="md:col-span-2 text-sm font-bold text-rose-700">
                    {fieldErrors.state}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {step === 4 ? (
          <div>
            <p className="text-sm font-bold text-[color:var(--accent)]">D · Confirmación</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em]">
              Revisa antes de comparar.
            </h2>
            <p className="mt-3 text-[color:var(--muted)]">
              Puedes volver sin perder respuestas. El servidor evaluará las cuatro rutas.
            </p>
            <dl className="mt-8 grid gap-px overflow-hidden rounded-3xl border border-[color:var(--line)] bg-[color:var(--line)] sm:grid-cols-2">
              {[
                ["Necesidad", form.objective ? objectiveLabels[form.objective] : "—"],
                ["Propósito", form.devicePurpose],
                [
                  "Presupuesto",
                  parseBudgetInput(form.budgetCop).toLocaleString("es-CO", {
                    style: "currency",
                    currency: "COP",
                    maximumFractionDigits: 0,
                  }),
                ],
                [
                  "Preferencia",
                  form.conditionPreference ? preferenceLabels[form.conditionPreference] : "—",
                ],
                [
                  "Equipo actual",
                  form.hasCurrentDevice === true
                    ? form.model
                    : "No registrado",
                ],
                [
                  "Capacidad",
                  form.hasCurrentDevice !== true
                    ? "No aplica"
                    : form.storageGb === "UNKNOWN"
                      ? "Desconocida"
                      : `${form.storageGb} GB`,
                ],
              ].map(([label, value]) => (
                <div key={label} className="bg-white p-5">
                  <dt className="text-xs font-black uppercase tracking-[0.13em] text-[color:var(--muted)]">
                    {label}
                  </dt>
                  <dd className="mt-2 font-extrabold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 rounded-2xl bg-[color:var(--surface)] p-5 text-sm leading-6 text-[color:var(--muted)]">
              El motor no diagnostica, no reserva inventario y no promete una retoma. Si
              falta evidencia, la ruta quedará condicionada o no evaluable.
            </div>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-7 rounded-2xl border border-black p-4 text-sm font-bold">
            {error}
          </p>
        ) : null}

        <div className="mt-9 flex flex-col-reverse gap-3 border-t border-[color:var(--line)] pt-6 sm:flex-row sm:justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={previousStep}
              disabled={submitting}
              className="min-h-12 rounded-full border border-[color:var(--line-strong)] px-6 font-bold"
            >
              Volver
            </button>
          ) : (
            <span />
          )}
          {step < 4 ? (
            <button
              type="button"
              onClick={() => void nextStep()}
              className="min-h-12 rounded-full bg-black px-8 font-extrabold text-white"
            >
              Guardar y continuar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void submit()}
              disabled={submitting}
              className="min-h-12 rounded-full bg-[color:var(--accent)] px-8 font-extrabold text-white disabled:opacity-60"
            >
              {submitting ? "Comparando cuatro rutas…" : "Generar recomendación"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
