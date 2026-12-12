import {
  definitiveCatalog,
  definitiveCatalogMetadata,
  getDefinitiveCatalogVisual,
} from "@/data/definitive-catalog";
import type { IPhoneTier } from "@/domain/iphone-model";

export type CatalogCondition = "NEW" | "USED";
export type CatalogAvailability = "ILLUSTRATIVE";

export type CatalogOffer = {
  id: string;
  sku: string;
  model: string;
  generation: number;
  tier: IPhoneTier;
  category: string;
  storageGb: number;
  condition: CatalogCondition;
  priceCop: number;
  availability: CatalogAvailability;
  comparisonUnits: number;
  sourceLabel: string;
  sourceReference: string;
  sourceRow: number;
  comparisonCriterion: string;
  grade: string;
  range: "BAJA" | "MEDIA" | "ALTA";
  image?: {
    src: `/products/${string}`;
    alt: string;
  };
};

export const catalogOffers: CatalogOffer[] = definitiveCatalog.map((entry) => {
  const visual = getDefinitiveCatalogVisual(entry.model);
  return {
    id: entry.sku,
    sku: entry.sku,
    model: entry.model,
    generation: entry.generation,
    tier: entry.tier,
    category:
      entry.tier === "PRO_MAX"
        ? "Pro Max"
        : entry.tier === "PRO"
          ? "Pro"
          : entry.tier === "MINI"
            ? "Mini"
            : "Estándar",
    storageGb: entry.storageGb,
    condition: entry.condition,
    priceCop: entry.price.finalCop,
    availability: "ILLUSTRATIVE",
    comparisonUnits: entry.comparisonAvailability.units,
    sourceLabel: definitiveCatalogMetadata.sourceFile,
    sourceReference: entry.commercialEvidence.sourceUrl,
    sourceRow: entry.commercialEvidence.sourceRow,
    comparisonCriterion: entry.commercialEvidence.comparisonCriterion,
    grade: entry.declaredGrade,
    range: entry.range,
    ...(visual ? { image: { src: visual.src, alt: visual.alt } } : {}),
  };
});

export const catalogMetadata = {
  version: `catalog-v3-${definitiveCatalogMetadata.sourceSha256}`,
  referenceCount: definitiveCatalogMetadata.referenceCount,
  unitCount: definitiveCatalogMetadata.comparisonUnitCount,
  usedUnits: definitiveCatalogMetadata.conditionUnitCounts.USED,
  newUnits: definitiveCatalogMetadata.conditionUnitCounts.NEW,
  sourceSha256: definitiveCatalogMetadata.sourceSha256,
  sourceFile: definitiveCatalogMetadata.sourceFile,
  sourceSheet: definitiveCatalogMetadata.sheetName,
  sourceRows: definitiveCatalogMetadata.sourceRows,
} as const;

export const catalogNotices = {
  source:
    "Las 12 referencias se importan del libro completo, hoja Costos e IVA, filas 4–15.",
  availability:
    "Las 30 unidades corresponden al modelo financiero y requieren confirmación física y comercial.",
  services:
    "Reparación y retoma se muestran como estimaciones académicas separadas del precio comercial del catálogo.",
} as const;

export function getCatalogOfferById(id: string) {
  return catalogOffers.find((offer) => offer.id === id || offer.sku === id);
}

export function getCatalogVisual(offer: CatalogOffer | undefined) {
  return offer?.image;
}

export const currentIPhoneModels = Array.from(
  new Set([
    "iPhone 8",
    "iPhone X",
    "iPhone XR",
    "iPhone XS",
    "iPhone 11",
    "iPhone 11 Pro",
    "iPhone 11 Pro Max",
    "iPhone 12 mini",
    "iPhone 12",
    "iPhone 12 Pro",
    "iPhone 12 Pro Max",
    ...catalogOffers.map((entry) => entry.model),
  ]),
);
