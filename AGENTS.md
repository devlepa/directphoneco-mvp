<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Contexto permanente de ejecución y producción — DirectPhone CO

Este proyecto ya está desplegado y operativo en Railway. Las modificaciones deben
ser compatibles con el entorno local y con la infraestructura de producción
existente.

### Arquitectura

- Next.js 16.4.6, React, TypeScript, Node.js 24.23.0 y npm.
- Zod para validaciones.
- SQLite para persistencia.
- Motor determinista de recomendación como fuente de verdad.
- Ollama autohospedado para las capacidades de IA.
- Git/GitHub para control de versiones.

### Railway

- Proyecto: `diligent-delight`.
- Ambiente: `production`.
- Región: `Amsterdam`.
- URL pública:
  `https://directphoneco-mvp-production.up.railway.app`.
- Servicio `directphoneco-mvp`: frontend, backend, endpoints, motor,
  administración y persistencia. Puerto 8080, directorio `/app`, volumen
  `/app/data`, base `/app/data/directphone-co-latest-9.sqlite3`.
- Servicio `ollama`: imagen `ollama/ollama:latest`, puerto 11434, volumen
  `/root/.ollama`, comunicación privada, sin dominio público.
- Railpack ejecuta `npm install`, `npm run build` y `npm run start`.
- El catálogo de producción debe funcionar desde el snapshot TypeScript; no
  depender del Excel original.

### Modelos y configuración

- Modelos existentes: `gemma3:270m` para reformulación y `qwen3:1.7b` para
  el asistente conversacional.
- Ambos están configurados para cuatro hilos de inferencia.
- Variables de producción existentes:
  `DIRECTPHONE_LLM_MODE`, `DIRECTPHONE_LLM_MODEL`,
  `DIRECTPHONE_ASSISTANT_MODEL`, `DIRECTPHONE_OLLAMA_URL`,
  `DIRECTPHONE_LLM_TIMEOUT_MS` y `DIRECTPHONE_DB_PATH`.
- Configuración esperada:
  - `DIRECTPHONE_LLM_MODE=assist`.
  - `DIRECTPHONE_LLM_MODEL=gemma3:270m`.
  - `DIRECTPHONE_ASSISTANT_MODEL=qwen3:1.7b`.
  - `DIRECTPHONE_OLLAMA_URL=http://ollama.railway.internal:11434`.
  - `DIRECTPHONE_LLM_TIMEOUT_MS=60000`.
  - `DIRECTPHONE_DB_PATH=/app/data/directphone-co-latest-9.sqlite3`.
- No modificar estos valores ni las variables de entorno.
- `resolveOllamaUrl` debe conservar las restricciones de seguridad y permitir
  loopback y el origen privado autorizado de Railway.
- Las llamadas a Ollama deben permanecer en el backend.

### Desarrollo local

- Ejecutar `npm run dev`; URL habitual `http://localhost:3000`.
- Ruta de decisión: `http://localhost:3000/guia`.
- Usar sesiones de demostración o pruebas aisladas.
- Ollama local: `http://127.0.0.1:11434`.
- No utilizar el dominio privado de Railway desde el computador local.
- No usar rutas absolutas del computador local dentro del código de producción.
- No exponer variables privadas mediante `NEXT_PUBLIC`.

### Protección de datos y arquitectura

- No modificar el volumen persistente ni la base SQLite de producción.
- No eliminar, reiniciar, sustituir ni sobrescribir datos históricos.
- Conservar los nueve recorridos históricos del piloto.
- No modificar precios, referencias, catálogo ni configuración de inferencia.
- Conservar respuestas deterministas de respaldo y la arquitectura híbrida.
- Mantener congruencia entre frontend, API, Zod, motor determinista,
  repositorio y simulación de compra.
- Mantener rutas relativas e imágenes locales del catálogo.
- No introducir dependencias innecesarias.

### Validación obligatoria

Antes de finalizar una modificación, ejecutar:

```text
git diff --check
npm test
npx tsc --noEmit
npm run build
```

Las pruebas deben usar bases temporales o locales y sesiones aisladas.

### Restricciones operativas

- No ejecutar `railway up`, `railway logs`, `railway ssh`, `git push` ni
  commits automáticamente.
- No administrar servicios, variables, volúmenes ni despliegues en Railway.
- El propietario decide cuándo publicar y validar la versión de producción.
