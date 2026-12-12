import type {
  DeviceFailure,
  DeviceFunctionality,
  OverallDeviceCondition,
} from "./device";
import type { CatalogSource } from "./product";

export type RepairOption = {
  id: string;
  label: string;
  failureCategory: DeviceFailure;
  estimatedCostCop: number | null;
  priceValidated: boolean;
  catalogApproved: boolean;
  requiresDiagnosis: boolean;
  source?: CatalogSource;
};

export type TradeInValue = {
  id: string;
  model: string;
  storageGb: number;
  estimatedValueCop: number | null;
  priceValidated: boolean;
  catalogApproved: boolean;
  requiresInspection: boolean;
  eligibleFunctionalities?: DeviceFunctionality[];
  eligibleOverallConditions?: OverallDeviceCondition[];
  source?: CatalogSource;
};
