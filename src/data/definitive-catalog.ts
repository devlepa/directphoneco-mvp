import {
  generatedDefinitiveCatalog,
  generatedDefinitiveCatalogMetadata,
} from "@/data/definitive-catalog.generated";

export const definitiveCatalog = generatedDefinitiveCatalog;
export const definitiveCatalogMetadata = generatedDefinitiveCatalogMetadata;

export type DefinitiveCatalogEntry = (typeof definitiveCatalog)[number];

type DefinitiveCatalogVisual = {
  readonly src: `/products/${string}`;
  readonly alt: string;
  readonly kind: "MODEL_REFERENCE";
  readonly isUnitSpecificEvidence: false;
};

/** Only local visuals that actually exist are exposed; missing art never blocks a product. */
const definitiveCatalogVisuals: Partial<
  Record<DefinitiveCatalogEntry["model"], DefinitiveCatalogVisual>
> = {
  "iPhone 13 mini": {
    src: "/products/iphone-13-mini-reference.png",
    alt: "Imagen de referencia del iPhone 13 mini",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 13": {
    src: "/products/iphone-13.jpg",
    alt: "Imagen de referencia del iPhone 13",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 13 Pro": {
    src: "/products/iphone-13-pro.jpg",
    alt: "Imagen de referencia del iPhone 13 Pro",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 14": {
    src: "/products/iphone-14.jpg",
    alt: "Imagen de referencia del iPhone 14",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 14 Pro": {
    src: "/products/iphone-14-pro.jpg",
    alt: "Imagen de referencia del iPhone 14 Pro",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 15": {
    src: "/products/iphone-15.jpg",
    alt: "Imagen de referencia del iPhone 15",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 15 Pro": {
    src: "/products/iphone-15-pro-reference.png",
    alt: "Imagen de referencia del iPhone 15 Pro",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 15 Pro Max": {
    src: "/products/iphone-15-pro-max-reference.png",
    alt: "Imagen de referencia del iPhone 15 Pro Max",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 16": {
    src: "/products/iphone-16.jpg",
    alt: "Imagen de referencia del iPhone 16",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 16 Pro Max": {
    src: "/products/iphone-16-pro-max-reference.png",
    alt: "Imagen de referencia del iPhone 16 Pro Max",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 18 Pro": {
    src: "/products/iphone-18-pro-reference.png",
    alt: "Imagen de referencia del iPhone 18 Pro",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
  "iPhone 18 Pro Max": {
    src: "/products/iphone-18-pro-max-reference.png",
    alt: "Imagen de referencia del iPhone 18 Pro Max",
    kind: "MODEL_REFERENCE",
    isUnitSpecificEvidence: false,
  },
};

export const definitiveCatalogNotices = {
  availability:
    "Las 30 unidades pertenecen al modelo financiero del catálogo; deben confirmarse físicamente antes de prometer entrega.",
  technicalEvidence:
    "Los usados requieren revisión individual de batería, IMEI, componentes y estado; el libro no aporta evidencia por unidad.",
  price:
    "El precio final proviene de la columna Z de Costos e IVA e incorpora el tratamiento de IVA declarado; no se suma IVA adicional.",
  warranty:
    "El libro fuente no confirma una garantía comercial por referencia; debe validarse antes de una operación.",
  visual:
    "La imagen es una referencia del modelo y no corresponde a una unidad ofrecida.",
} as const;

export function getDefinitiveCatalogEntryBySku(sku: string) {
  return definitiveCatalog.find((entry) => entry.sku === sku);
}

export function getDefinitiveCatalogVisual(model: string) {
  return definitiveCatalogVisuals[
    model as DefinitiveCatalogEntry["model"]
  ];
}
