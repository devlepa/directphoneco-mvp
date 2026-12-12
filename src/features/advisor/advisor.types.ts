import type { CustomerProfile } from "@/domain/customer-profile";
import type { CurrentDevice } from "@/domain/device";
import type { Product } from "@/domain/product";
import type { RepairOption, TradeInValue } from "@/domain/valuation";

export type AdvisorInput = {
  profile: CustomerProfile;
  currentDevice?: CurrentDevice;
};

export type AdvisorCatalogs = {
  catalogVersion: string;
  /** Approved used comparison references from the definitive XLSX. */
  usedProducts: Product[];
  /** New-device references from the complementary local catalog. */
  newProducts?: Product[];
  /** Academic repair estimates; every result remains subject to diagnosis. */
  repairOptions?: RepairOption[];
  /** Academic trade-in references; every result remains subject to inspection. */
  tradeInValues?: TradeInValue[];
};
