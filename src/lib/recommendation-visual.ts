import {
  catalogOffers,
  getCatalogOfferById,
  getCatalogVisual,
} from "@/data/catalog";

export function resolveCommercialVisual(productId: string) {
  return getCatalogVisual(getCatalogOfferById(productId));
}

export function resolveCurrentDeviceVisual(
  model: string | null | undefined,
  storageGb: number | null | undefined,
) {
  if (!model || storageGb === null || storageGb === undefined) return undefined;
  const offer = catalogOffers.find(
    (candidate) =>
      candidate.model === model && candidate.storageGb === storageGb,
  );
  return getCatalogVisual(offer);
}
