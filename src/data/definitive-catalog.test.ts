import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  definitiveCatalog,
  getDefinitiveCatalogVisual,
} from "./definitive-catalog";

test("cada referencia del catálogo tiene una imagen local disponible", () => {
  assert.equal(definitiveCatalog.length, 12);
  const visualSources = new Set<string>();

  for (const entry of definitiveCatalog) {
    const visual = getDefinitiveCatalogVisual(entry.model);

    assert.ok(visual, `${entry.model} no tiene imagen configurada`);
    visualSources.add(visual.src);
    assert.ok(
      existsSync(join(process.cwd(), "public", visual.src.slice(1))),
      `${entry.model} apunta a un archivo inexistente: ${visual.src}`,
    );
  }

  assert.equal(
    visualSources.size,
    definitiveCatalog.length,
    "Cada referencia debe usar una imagen propia del modelo",
  );
});
