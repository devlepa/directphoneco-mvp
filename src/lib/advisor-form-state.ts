import type { CustomerObjective } from "@/domain/customer-profile";

export type DeviceRequirements = {
  modelAndStorage: boolean;
  state: boolean;
  failures: boolean;
};

export function formatBudgetInput(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("es-CO");
}

export function parseBudgetInput(value: string): number {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

export function deviceRequirements(
  objective: CustomerObjective,
  hasCurrentIphone: boolean | null,
): DeviceRequirements {
  const hasDevice = hasCurrentIphone === true;
  const requiresDevice = objective === "REPAIR" || objective === "TRADE_IN";

  return {
    modelAndStorage: hasDevice || (requiresDevice && hasCurrentIphone !== false),
    state: hasDevice && (objective === "REPAIR" || objective === "TRADE_IN"),
    failures: hasDevice && objective === "REPAIR",
  };
}

export function requiresCurrentIphone(objective: CustomerObjective): boolean {
  return objective === "REPAIR" || objective === "TRADE_IN";
}
