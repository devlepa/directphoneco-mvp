"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

type ChatRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  productIds?: string[];
  source?: string;
};

type AssistantApiResponse =
  | {
      data: {
        answer: string;
        productIds: string[];
        source: string;
      };
    }
  | { error?: { message?: string } };

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "¡Hola! Puedo ayudarte con el catálogo, compra nueva o usada, reparación, retoma, garantías y soporte técnico. ¿Qué quieres consultar?",
};

const suggestedQuestions = [
  "¿Tienen iPhone 18?",
  "¿Qué diferencia hay entre nuevo y usado?",
  "¿Cómo funciona la retoma?",
  "¿Cómo funcionan las garantías?",
  "¿Cómo contacto al soporte técnico?",
];

function createMessageId(role: ChatRole) {
  return `${role}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function apiError(payload: AssistantApiResponse, fallback: string) {
  return "error" in payload ? payload.error?.message ?? fallback : fallback;
}

export function FloatingAiAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef(false);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const closeAssistant = useCallback(() => {
    setOpen(false);
    window.requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closeAssistant();
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [closeAssistant, open]);

  useEffect(() => {
    if (open && !pending) inputRef.current?.focus();
  }, [open, pending]);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      pendingRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, pending]);

  function startNewConversation() {
    requestIdRef.current += 1;
    pendingRef.current = false;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setMessages([welcomeMessage]);
    setInput("");
    setError("");
    setPending(false);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function sendMessage(rawMessage: string) {
    const message = rawMessage.trim();
    if (!message || pendingRef.current) return;

    pendingRef.current = true;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const userMessage: ChatMessage = {
      id: createMessageId("user"),
      role: "user",
      content: message,
    };
    const history = messages
      .filter((item) => item.id !== welcomeMessage.id)
      .slice(-6)
      .map(({ role, content }) => ({ role, content }));

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setError("");
    setPending(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
        signal: abortController.signal,
      });
      const payload = (await response.json()) as AssistantApiResponse;
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          apiError(payload, "El asistente local no pudo responder en este momento."),
        );
      }
      if (
        requestId !== requestIdRef.current ||
        abortController.signal.aborted
      ) {
        return;
      }

      setMessages((current) => [
        ...current,
        {
          id: createMessageId("assistant"),
          role: "assistant",
          content: payload.data.answer,
          productIds: payload.data.productIds,
          source: payload.data.source,
        },
      ]);
    } catch (cause) {
      if (
        requestId !== requestIdRef.current ||
        abortController.signal.aborted
      ) {
        return;
      }
      setMessages((current) =>
        current.filter((item) => item.id !== userMessage.id),
      );
      setInput(message);
      setError(
        cause instanceof Error
          ? cause.message
          : "El asistente local no pudo responder en este momento.",
      );
    } finally {
      if (requestId !== requestIdRef.current) return;
      abortControllerRef.current = null;
      pendingRef.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <div className="fixed bottom-24 right-4 z-[60] flex flex-col items-end sm:right-6">
      {open ? (
        <section
          id="directphone-ai-assistant"
          role="dialog"
          aria-modal="false"
          aria-labelledby="directphone-ai-title"
          className="mb-3 flex max-h-[min(40rem,calc(100dvh-12rem))] w-[calc(100vw-2rem)] max-w-[24rem] flex-col overflow-hidden rounded-[1.5rem] border border-black/15 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.24)]"
        >
          <header className="flex items-center justify-between gap-4 bg-black px-5 py-4 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xs font-black text-black">
                IA
              </span>
              <div className="min-w-0">
                <h2 id="directphone-ai-title" className="truncate font-extrabold">
                  Asistente DirectPhone
                </h2>
                <p className="mt-0.5 text-xs text-white/55">Ollama local · catálogo y soporte</p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeAssistant}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-white/20 text-lg transition hover:bg-white hover:text-black"
              aria-label="Cerrar asistente"
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <div className="flex items-center justify-between gap-3 border-b border-[color:var(--line)] bg-[color:var(--surface)] px-5 py-3">
            <p className="text-[11px] leading-4 text-[color:var(--muted)]">
              No compartas nombres, teléfonos, documentos ni IMEI. El chat no se guarda.
            </p>
            <button
              type="button"
              onClick={startNewConversation}
              className="shrink-0 rounded-full border border-black/20 bg-white px-3 py-2 text-[11px] font-extrabold text-black transition hover:border-black hover:bg-black hover:text-white"
            >
              Nueva conversación
            </button>
          </div>

          <div
            className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[color:var(--canvas)] px-4 py-5"
            aria-live="polite"
            aria-busy={pending}
          >
            {messages.map((message) => (
              <article
                key={message.id}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                    message.role === "user"
                      ? "rounded-br-md bg-black text-white"
                      : "rounded-bl-md border border-[color:var(--line)] bg-white text-[color:var(--ink)]"
                  }`}
                >
                  <p>{message.content}</p>
                  {message.productIds && message.productIds.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {message.productIds.map((productId) => (
                        <Link
                          key={productId}
                          href={`/equipo/${encodeURIComponent(productId)}`}
                          className="rounded-full border border-black/15 bg-[color:var(--surface)] px-3 py-1.5 text-xs font-extrabold text-black transition hover:border-black"
                          onClick={() => setOpen(false)}
                        >
                          Ver {productId} →
                        </Link>
                      ))}
                    </div>
                  ) : null}
                  {message.role === "assistant" && message.source ? (
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[color:var(--muted)]">
                      {message.source === "ollama" ? "Respuesta con IA local" : "Respuesta informativa"}
                    </p>
                  ) : null}
                </div>
              </article>
            ))}

            {messages.length === 1 ? (
              <div className="flex flex-wrap gap-2">
                {suggestedQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={pending}
                    onClick={() => void sendMessage(question)}
                    className="rounded-full border border-[color:var(--line-strong)] bg-white px-3 py-2 text-left text-xs font-bold transition hover:border-black hover:bg-[color:var(--surface)] disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            ) : null}

            {pending ? (
              <div className="flex items-center gap-2 text-xs font-bold text-[color:var(--muted)]">
                <span className="size-2 animate-pulse rounded-full bg-black" />
                Consultando el modelo local…
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          {error ? (
            <p role="alert" className="border-t border-[color:var(--line)] bg-amber-50 px-4 py-3 text-xs font-bold leading-5 text-amber-950">
              {error} Puedes consultar el catálogo o usar WhatsApp.
            </p>
          ) : null}

          <form onSubmit={submit} className="border-t border-[color:var(--line)] bg-white p-3">
            <label htmlFor="directphone-ai-question" className="sr-only">
              Pregunta para el asistente
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                id="directphone-ai-question"
                type="text"
                value={input}
                maxLength={500}
                disabled={pending}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Pregunta por catálogo, garantía o soporte…"
                className="min-h-11 min-w-0 flex-1 rounded-full border border-[color:var(--line-strong)] px-4 text-sm outline-none transition focus:border-black focus:ring-4 focus:ring-black/10 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={pending || !input.trim()}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-black text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="Enviar pregunta"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current stroke-2">
                  <path d="m4 4 16 8-16 8 3-8-3-8Z" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M7 12h13" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => (open ? closeAssistant() : setOpen(true))}
        aria-expanded={open}
        aria-controls="directphone-ai-assistant"
        className="group flex min-h-14 items-center gap-3 rounded-full border border-white/15 bg-black p-2 pr-5 text-left text-white shadow-[0_12px_35px_rgba(0,0,0,0.28)] transition hover:-translate-y-0.5 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xs font-black text-black transition group-hover:rotate-3">
          IA
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-extrabold">Asistente IA</span>
          <span className="block text-[10px] text-white/55">Pregunta aquí</span>
        </span>
      </button>
    </div>
  );
}
