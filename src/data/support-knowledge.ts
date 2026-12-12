export const SUPPORT_KNOWLEDGE_VERSION =
  "directphone-support-knowledge-v2-simulated-purchase";

export type SupportKnowledgeStatus = "DEMO_DRAFT";

export type SupportTopic =
  | "GREETING"
  | "SCOPE"
  | "WARRANTY"
  | "TECHNICAL_SUPPORT"
  | "BUY_NEW"
  | "BUY_USED"
  | "REPAIR"
  | "TRADE_IN";

/**
 * Customer-support knowledge for the local MVP.
 *
 * DEMO_DRAFT is deliberately explicit: the technician identity and address are
 * fictional presentation data, while warranty terms remain unconfirmed. They
 * must not be promoted to production claims without written business approval.
 */
export const supportKnowledge = {
  version: SUPPORT_KNOWLEDGE_VERSION,
  status: "DEMO_DRAFT" as SupportKnowledgeStatus,
  publicationRule:
    "Los datos marcados como demostración o borrador no se pueden presentar como una sede, técnico, horario, garantía u obligación comercial real.",
  greeting:
    "¡Hola! Soy el asistente virtual de DirectPhone CO. Puedo ayudarte a revisar el catálogo, precios con IVA, diferencias entre nuevo y usado, reparación, retoma, garantías pendientes y el proceso de soporte técnico.",
  catalogHelp:
    "Cuéntame qué modelo, capacidad, presupuesto o ruta quieres revisar. Puedo mostrar referencias reales del catálogo; para una recomendación personal debes usar la guía de decisión.",
  assistantScope: [
    "Explicar productos que existen en el catálogo vigente.",
    "Comparar de forma informativa compra nueva, compra usada, reparación y retoma.",
    "Explicar el registro de una intención de compra simulada para referencias nuevas o usadas.",
    "Explicar precios finales con IVA, stock por referencia y datos pendientes.",
    "Orientar sobre el proceso de soporte y los canales disponibles.",
  ],
  boundaries: [
    "No decide la ruta personalizada ni reemplaza el motor de reglas.",
    "No confirma stock, entrega, garantía, inspección, IMEI, diagnóstico ni retoma.",
    "No solicita nombres, documentos, teléfonos, correos, fotografías, Apple ID ni IMEI completo.",
    "La simulación no procesa pagos, no reserva inventario y no constituye un pedido ni una venta real.",
  ],
  routes: {
    BUY_NEW: {
      label: "Comprar nuevo",
      explanation:
        "Compara referencias declaradas como nuevas con precio final de catálogo e IVA incluido. La entrega, la disponibilidad física y cualquier garantía comercial requieren confirmación escrita antes de pagar.",
    },
    BUY_USED: {
      label: "Comprar usado con revisión",
      explanation:
        "Compara referencias usadas con precio final e IVA incluido. Cada unidad requiere revisar batería, IMEI y propiedad, componentes, funcionamiento, estado físico y disponibilidad; aparecer en el catálogo no equivale a certificación.",
    },
    REPAIR: {
      label: "Reparar el equipo actual",
      explanation:
        "Usa referencias académicas de costo únicamente para fallas declaradas que tengan una tarifa disponible. El valor es orientativo y necesita diagnóstico, cotización y autorización antes de intervenir el equipo.",
    },
    TRADE_IN: {
      label: "Entregar como parte de pago",
      explanation:
        "Usa una valoración académica que debe coincidir con modelo y capacidad y la compara con un reemplazo superior. La aceptación depende de propiedad, IMEI, funcionamiento, estado e inspección; el MVP no genera devoluciones de dinero ni saldos a favor.",
    },
  },
  warrantyGuide: {
    status: "UNVERIFIED_DRAFT" as const,
    general:
      "El catálogo fuente no confirma una duración ni una cobertura comercial de garantía por referencia. Antes de cualquier operación se deben confirmar por escrito vendedor responsable, duración, fecha de inicio, cobertura, exclusiones, canal y procedimiento de reclamación.",
    newDevices:
      "La condición nueva no permite prometer automáticamente una garantía específica. La garantía comercial, si existe, debe aparecer en la cotización o documento de venta definitivo.",
    usedDevices:
      "La condición usada y la revisión pendiente no equivalen a certificación ni a una garantía confirmada. La cobertura de batería, pantalla, cámaras, componentes o daños previos debe quedar expresamente documentada.",
    repairs:
      "Una garantía sobre una reparación solo puede referirse al trabajo y repuesto realmente aprobados. Su duración, cobertura y exclusiones permanecen pendientes de una política comercial escrita.",
    tradeIn:
      "La retoma es una valoración sujeta a inspección, no una garantía de aceptación ni de valor. Una valoración preliminar puede cambiar o ser rechazada.",
    customerGuidance: [
      "Pedir términos por escrito antes de pagar o entregar el equipo.",
      "Conservar cotización, comprobante, diagnóstico y seriales de los repuestos cuando corresponda.",
      "No aceptar expresiones como garantía total si no indican cobertura, duración y responsable.",
      "Escalar cualquier duda legal o comercial a una persona autorizada; el asistente no ofrece asesoría jurídica.",
    ],
  },
  technicalSupport: {
    status: "DEMO_PROFILE" as const,
    summary:
      "El soporte técnico descrito aquí demuestra el flujo del prototipo y no representa todavía una operación presencial habilitada.",
    technician: {
      name: "Juan",
      role: "Técnico de referencia del prototipo",
      city: "Bogotá D. C.",
      demoAddress:
        "Calle 00 # 00-00, Bogotá D. C. (dirección de demostración; no es un punto de atención real)",
      status: "FICTIONAL_NON_OPERATIONAL" as const,
      warning:
        "Juan y la dirección son datos creados únicamente para demostrar el MVP. No representan una persona contratada ni un punto de atención real; confirma por WhatsApp antes de desplazarte.",
    },
    access:
      "La demostración no admite atención presencial espontánea. Primero se deben confirmar por WhatsApp un técnico, una sede, un horario y una cita reales.",
    process: [
      "Recibir la consulta sin pedir datos sensibles innecesarios.",
      "Identificar modelo, capacidad y síntoma declarado sin afirmar un diagnóstico.",
      "Confirmar un canal, técnico, sede y horario reales antes de programar atención.",
      "Realizar inspección y diagnóstico presencial o técnico autorizado.",
      "Entregar una cotización escrita con trabajo, repuestos, precio, tiempo y garantía aplicable.",
      "Intervenir el equipo únicamente después de la aprobación expresa de la persona.",
      "Registrar entrega, pruebas realizadas y condiciones de cualquier garantía acordada.",
    ],
  },
  escalation: {
    channel:
      "Usar el botón de WhatsApp configurado en el sitio para solicitar confirmación humana.",
    urgentCases:
      "Si el equipo presenta calentamiento extremo, batería inflada, humo, olor inusual o contacto reciente con líquido, dejar de usarlo y buscar evaluación técnica presencial segura; el chat no debe indicar una reparación casera.",
  },
} as const;

export const supportAnswerTemplates: Record<SupportTopic, string> = {
  GREETING: `${supportKnowledge.greeting} ${supportKnowledge.catalogHelp}`,
  SCOPE: `Puedo ayudarte con ${supportKnowledge.assistantScope.join("; ").toLocaleLowerCase("es-CO")} ${supportKnowledge.boundaries[0]}`,
  WARRANTY: `${supportKnowledge.warrantyGuide.general} ${supportKnowledge.warrantyGuide.customerGuidance[0]}`,
  TECHNICAL_SUPPORT: `${supportKnowledge.technicalSupport.summary} ${supportKnowledge.technicalSupport.technician.warning} ${supportKnowledge.technicalSupport.access}`,
  BUY_NEW: supportKnowledge.routes.BUY_NEW.explanation,
  BUY_USED: supportKnowledge.routes.BUY_USED.explanation,
  REPAIR: supportKnowledge.routes.REPAIR.explanation,
  TRADE_IN: supportKnowledge.routes.TRADE_IN.explanation,
};

export function getAssistantSupportContext() {
  return {
    version: supportKnowledge.version,
    status: supportKnowledge.status,
    publicationRule: supportKnowledge.publicationRule,
    routes: supportKnowledge.routes,
    warrantyGuide: supportKnowledge.warrantyGuide,
    technicalSupport: supportKnowledge.technicalSupport,
    escalation: supportKnowledge.escalation,
  };
}
