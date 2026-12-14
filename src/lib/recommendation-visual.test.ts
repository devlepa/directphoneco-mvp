import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveCommercialVisual,
  resolveCurrentDeviceVisual,
} from "./recommendation-visual";

test("resuelve únicamente imágenes locales correspondientes al producto exacto", () => {
  const newVisual = resolveCommercialVisual("DP-16-PRO-MAX-256");
  assert.equal(newVisual?.src, "/products/iphone-16-pro-max-reference.png");
  assert.equal(resolveCommercialVisual("NO_EXISTE"), undefined);
  assert.equal(
    resolveCurrentDeviceVisual("iPhone 13", 128)?.src,
    "/products/iphone-13.jpg",
  );
  assert.equal(resolveCurrentDeviceVisual("iPhone 13", 999), undefined);
});
