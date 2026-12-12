const defaultBaseUrl = "http://127.0.0.1:11434";
const defaultModel = "gemma3:270m";

function localOllamaOrigin(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("DIRECTPHONE_OLLAMA_URL no es una URL válida.");
  }

  const loopbackHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
  if (
    url.protocol !== "http:" ||
    !loopbackHosts.has(url.hostname) ||
    url.username ||
    url.password ||
    (url.pathname !== "/" && url.pathname !== "") ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "DIRECTPHONE_OLLAMA_URL debe ser un origen HTTP local sin credenciales ni ruta.",
    );
  }
  return url.origin;
}

function installedModelNames(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.models)) {
    throw new Error("Ollama respondió con una lista de modelos no reconocible.");
  }
  return payload.models.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const name = typeof entry.name === "string" ? entry.name : undefined;
    const model = typeof entry.model === "string" ? entry.model : undefined;
    return [name, model].filter(Boolean);
  });
}

const baseUrl = localOllamaOrigin(
  process.env.DIRECTPHONE_OLLAMA_URL?.trim() || defaultBaseUrl,
);
const model = process.env.DIRECTPHONE_LLM_MODEL?.trim() || defaultModel;
const assistantModel =
  process.env.DIRECTPHONE_ASSISTANT_MODEL?.trim() || model;
const configuredModels = [...new Set([model, assistantModel])];
if (configuredModels.some((configuredModel) => configuredModel.endsWith(":cloud"))) {
  throw new Error("El verificador solo admite modelos locales, no etiquetas :cloud.");
}

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 30_000);

try {
  const tagsResponse = await fetch(`${baseUrl}/api/tags`, {
    headers: { Accept: "application/json" },
    signal: controller.signal,
  });
  if (!tagsResponse.ok) {
    throw new Error(`Ollama respondió HTTP ${tagsResponse.status} al listar modelos.`);
  }
  const names = installedModelNames(await tagsResponse.json());
  const missingModel = configuredModels.find(
    (configuredModel) => !names.includes(configuredModel),
  );
  if (missingModel) {
    throw new Error(
      `El modelo ${missingModel} no está descargado. Ejecuta: ollama pull ${missingModel}`,
    );
  }

  const chatResponse = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        {
          role: "system",
          content:
            "Responde en español y devuelve únicamente el objeto JSON solicitado.",
        },
        {
          role: "user",
          content:
            "Redacta una explicación breve que indique que la orientación requiere revisión humana.",
        },
      ],
      format: {
        type: "object",
        properties: { explanation: { type: "string" } },
        required: ["explanation"],
        additionalProperties: false,
      },
      options: { temperature: 0, num_ctx: 2_048, num_predict: 80 },
      keep_alive: "2m",
    }),
    signal: controller.signal,
  });
  if (!chatResponse.ok) {
    throw new Error(`Ollama respondió HTTP ${chatResponse.status} al generar texto.`);
  }
  const responseBody = await chatResponse.json();
  const content = responseBody?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Ollama no devolvió message.content.");
  }
  const parsed = JSON.parse(content);
  if (typeof parsed?.explanation !== "string" || parsed.explanation.trim().length < 10) {
    throw new Error("El modelo no respetó el esquema mínimo de explicación.");
  }

  process.stdout.write(
    `${JSON.stringify(
      {
        status: "ok",
        runtime: baseUrl,
        model,
        assistantModel,
        inputTokens: responseBody.prompt_eval_count ?? null,
        outputTokens: responseBody.eval_count ?? null,
        sample: parsed.explanation.trim(),
      },
      null,
      2,
    )}\n`,
  );
} catch (error) {
  const message =
    error instanceof Error && error.name === "AbortError"
      ? "Ollama no respondió dentro de 30 segundos."
      : error instanceof TypeError && error.message === "fetch failed"
        ? `No se pudo conectar a ${baseUrl}. Instala o inicia Ollama y vuelve a intentar.`
      : error instanceof Error
        ? error.message
        : String(error);
  process.stderr.write(`LLM local no disponible: ${message}\n`);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
