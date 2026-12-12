import { catalogMetadata, catalogOffers } from "@/data/catalog";
import {
  repairReferenceOptions,
  tradeInReferenceValues,
} from "@/data/service-reference-catalog";
import type { Product } from "@/domain/product";
import type { AdvisorCatalogs } from "./advisor.types";

function rangeFromCatalog(range: "BAJA" | "MEDIA" | "ALTA") {
  if (range === "ALTA") return "HIGH" as const;
  if (range === "MEDIA") return "MEDIUM" as const;
  return "LOW" as const;
}

function productFromOffer(
  offer: (typeof catalogOffers)[number],
): Product {
  const isUsed = offer.condition === "USED";
  return {
    id: offer.id,
    sku: offer.sku,
    model: offer.model,
    generation: offer.generation,
    tier: offer.tier,
    storageGb: offer.storageGb,
    condition: offer.condition,
    range: rangeFromCatalog(offer.range),
    priceCop: offer.priceCop,
    priceValidated: true,
    catalogApproved: true,
    availability: offer.availability,
    comparisonUnits: offer.comparisonUnits,
    warrantyMonths: null,
    warrantyStatus: "NOT_AVAILABLE",
    grade: offer.grade,
    batteryHealth: null,
    batteryStatus: "NOT_AVAILABLE",
    technicalStatus: isUsed ? "PENDING" : "NOT_AVAILABLE",
    imeiStatus: isUsed ? "PENDING" : "NOT_AVAILABLE",
    componentsStatus: isUsed ? "PENDING" : "NOT_AVAILABLE",
    source: {
      label: offer.sourceLabel,
      reference: `${offer.sourceReference} · fila ${offer.sourceRow}`,
    },
  };
}

const products = catalogOffers.map(productFromOffer);

export const advisorCatalogs: AdvisorCatalogs = {
  catalogVersion: catalogMetadata.version,
  usedProducts: products.filter((product) => product.condition === "USED"),
  newProducts: products.filter((product) => product.condition === "NEW"),
  repairOptions: repairReferenceOptions,
  tradeInValues: tradeInReferenceValues,
};
