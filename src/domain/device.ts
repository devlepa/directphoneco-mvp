export type DeviceCondition = "GOOD" | "DAMAGED" | "UNKNOWN";

export type BodyCondition = "GOOD" | "WORN" | "DAMAGED" | "UNKNOWN";

export type DeviceFunctionality =
  | "FUNCTIONAL"
  | "PARTIAL"
  | "NOT_FUNCTIONAL"
  | "UNKNOWN";

export type OverallDeviceCondition = "GOOD" | "FAIR" | "POOR" | "UNKNOWN";

export type DeviceFailure =
  | "BATTERY"
  | "SCREEN"
  | "CAMERA"
  | "CHARGING"
  | "OTHER";

export type CurrentDevice = {
  model: string;
  /** null means the participant does not know the capacity. */
  storageGb: number | null;
  batteryHealth?: number;
  screenCondition: DeviceCondition;
  cameraCondition: DeviceCondition;
  bodyCondition: BodyCondition;
  knownFailures: DeviceFailure[];
  previousRepairs: boolean | null;
  /** Omitted values are normalized to UNKNOWN before evaluation. */
  functionality?: DeviceFunctionality;
  /** Omitted values are normalized to UNKNOWN before evaluation. */
  overallCondition?: OverallDeviceCondition;
  requiresTechnicalInspection: boolean;
};
