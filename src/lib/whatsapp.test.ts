import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWhatsAppMessage,
  buildWhatsAppUrlForNumber,
  formatWhatsAppNumber,
  getWhatsAppContact,
  normalizeWhatsAppNumber,
} from "./whatsapp";

const messageInput = {
  sessionId: "session-demo",
  requestedRoute: "UNSURE",
  budgetCop: 2_000_000,
  recommendedRoute: "REPAIR",
  priceCop: 350_000,
  priceType: "ESTIMATE",
  currentDevice: {
    model: "iPhone 13",
    storageGb: 128,
    declaredIssue: "batería",
  },
};

test("normaliza un celular colombiano local para wa.me", () => {
  assert.equal(normalizeWhatsAppNumber("314 217 1322"), "573142171322");
  assert.equal(normalizeWhatsAppNumber("+57 314 217 1322"), "573142171322");
  assert.equal(normalizeWhatsAppNumber("00573142171322"), "573142171322");
});

test("rechaza configuraciones que no tienen longitud E.164 válida", () => {
  assert.equal(normalizeWhatsAppNumber(""), null);
  assert.equal(normalizeWhatsAppNumber("12345"), null);
  assert.equal(normalizeWhatsAppNumber("1234567890123456"), null);
});

test("formatea el número colombiano para mostrarlo a la persona", () => {
  assert.equal(formatWhatsAppNumber("573142171322"), "+57 314 217 1322");
  assert.equal(formatWhatsAppNumber("15551234567"), "+15551234567");
});

test("crea un enlace wa.me con un mensaje codificado", () => {
  assert.equal(
    buildWhatsAppUrlForNumber("3142171322", "Hola, ¿me ayudas?"),
    "https://wa.me/573142171322?text=Hola%2C%20%C2%BFme%20ayudas%3F",
  );
  assert.equal(buildWhatsAppUrlForNumber("incompleto", "Hola"), null);
});

test("expone datos reutilizables de contacto", () => {
  assert.deepEqual(getWhatsAppContact("3142171322", "Hola"), {
    number: "573142171322",
    displayNumber: "+57 314 217 1322",
    href: "https://wa.me/573142171322?text=Hola",
  });
});

test("describe por defecto la ruta recomendada en el mensaje contextual", () => {
  const message = buildWhatsAppMessage(messageInput);

  assert.match(message, /Ruta recomendada: reparar mi iPhone\./u);
  assert.match(message, /valor estimado sujeto a revisión/u);
  assert.match(message, /Falla declarada: batería\./u);
});

test("distingue una alternativa consultada de la recomendación principal", () => {
  const message = buildWhatsAppMessage({
    ...messageInput,
    recommendedRoute: "TRADE_IN",
    routeContext: "consulted",
    priceCop: null,
    priceType: "PENDING",
  });

  assert.match(
    message,
    /Ruta consultada: entregar mi iPhone como parte de pago\./u,
  );
  assert.doesNotMatch(message, /Ruta recomendada:/u);
  assert.match(message, /pendiente de cotización o diagnóstico/u);
});
