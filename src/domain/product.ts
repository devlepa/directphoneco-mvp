import type { IPhoneTier } from "./iphone-model";

export type ProductCondition = "NEW" | "USED";

export type ProductAvailability =
  | "AVAILABLE"
  | "ILLUSTRATIVE"
  | "UNAVAILABLE"
  | "UNKNOWN";

export type EvidenceStatus = "VERIFIED" | "PENDING" | "NOT_AVAILABLE";

export type ProductRange = "LOW" | "MEDIUM" | "HIGH";

export type CatalogSource = {
  label: string;
  reference?: string;
  checkedAt?: string;
};

/** A comparable reference, not a promise of inventory or an inspected unit. */
export type Product = {
  id: string;
  sku?: string;
  model: string;
  generation?: number;
  tier?: IPhoneTier;
  storageGb: number;
  condition: ProductCondition;
  range?: ProductRange;
  priceCop: number | null;
  priceValidated: boolean;
  catalogApproved: boolean;
  availability: ProductAvailability;
  comparisonUnits?: number;
  warrantyMonths?: number | null;
  warrantyStatus?: "CONFIRMED" | "PROJECTED" | "NOT_AVAILABLE";
  grade?: string | null;
  batteryHealth?: number | null;
  batteryStatus?: EvidenceStatus;
  technicalStatus?: EvidenceStatus;
  imeiStatus?: EvidenceStatus;
  componentsStatus?: EvidenceStatus;
  displayRefreshHz?: number;
  cameraMegapixels?: number;
  source?: CatalogSource;
};
