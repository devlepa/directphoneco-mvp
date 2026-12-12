import assert from "node:assert/strict";
import test from "node:test";
import {
  getAssistantSupportContext,
  supportAnswerTemplates,
  supportKnowledge,
} from "./support-knowledge";

test("marca explícitamente como demostración los datos inventados de soporte", () => {
  assert.equal(supportKnowledge.status, "DEMO_DRAFT");
  assert.equal(supportKnowledge.technicalSupport.status, "DEMO_PROFILE");
  assert.equal(
    supportKnowledge.technicalSupport.technician.status,
    "FICTIONAL_NON_OPERATIONAL",
  );
  assert.match(
    supportKnowledge.technicalSupport.technician.demoAddress,
    /no es un punto de atención real/u,
  );
  assert.match(
    supportKnowledge.technicalSupport.technician.warning,
    /confirma por WhatsApp antes de desplazarte/u,
  );
});

test("la guía de garantías conserva las coberturas como no verificadas", () => {
  assert.equal(supportKnowledge.warrantyGuide.status, "UNVERIFIED_DRAFT");
  assert.match(supportKnowledge.warrantyGuide.general, /no confirma/u);
  assert.match(
    supportKnowledge.warrantyGuide.usedDevices,
    /no equivalen a certificación/u,
  );
  assert.match(supportKnowledge.warrantyGuide.repairs, /pendientes/u);
});

test("expone respuestas y contexto reutilizables sin mutar la fuente", () => {
  assert.match(supportAnswerTemplates.GREETING, /asistente virtual/u);
  assert.match(supportAnswerTemplates.TECHNICAL_SUPPORT, /demostrar el MVP/u);

  const context = getAssistantSupportContext();
  assert.equal(context.version, supportKnowledge.version);
  assert.equal(context.routes.TRADE_IN.label, "Entregar como parte de pago");
  assert.deepEqual(context.warrantyGuide, supportKnowledge.warrantyGuide);
});

test("explica la compra simulada sin presentarla como una operación real", () => {
  assert.equal(
    supportKnowledge.version,
    "directphone-support-knowledge-v2-simulated-purchase",
  );
  assert.equal(
    supportKnowledge.assistantScope.some((item) =>
      item.includes("intención de compra simulada"),
    ),
    true,
  );
  const boundaries = supportKnowledge.boundaries.join(" ");
  assert.match(boundaries, /no procesa pagos/u);
  assert.match(boundaries, /no reserva inventario/u);
  assert.match(boundaries, /no constituye un pedido ni una venta real/u);
});
