import { data } from "@/lib/data";
import { simulateFuel } from "@/lib/fuel-simulation";

/** Illustrative scenario coupling; no calibrated causal model or operational writes. */
export const cascadeSource = {
  waterDemand: [...data.scenario1.daily_p50_first_week],
  waterCapacity: data.scenario1.daily_p90_peak,
  fleet: data.scenario2.available_before_maint,
  fuelCapacity: data.scenario4.storage_cap_L,
  fuelDemand: data.scenario4.daily_by_scenario["중간(경계강화)"],
} as const;

export const cascadeLimits = {
  initialStock: { min: 0, max: cascadeSource.fuelCapacity, step: 1000 },
  fuelDemand: { min: 0, max: 120000, step: 100 },
  receiptAmount: { min: 0, max: cascadeSource.fuelCapacity, step: 1000 },
  receiptDay: { min: 1, max: 7, step: 1 },
  receiptDelay: { min: 0, max: 7, step: 1 },
  unavailableVehicles: { min: 0, max: cascadeSource.fleet, step: 1 },
  informationWaitHours: { min: 0, max: 72, step: 1 },
  fuelDependencyPct: { min: 0, max: 100, step: 1 },
} as const;
export type CascadeInputs = { [K in keyof typeof cascadeLimits]: number };
export const cascadeDefaults: CascadeInputs = {
  initialStock: cascadeSource.fuelCapacity,
  fuelDemand: cascadeSource.fuelDemand,
  receiptAmount: 200000,
  receiptDay: 4,
  receiptDelay: 3,
  unavailableVehicles: 26,
  informationWaitHours: 24,
  fuelDependencyPct: 100,
};

export function simulateCascade(input: CascadeInputs) {
  for (const key of Object.keys(cascadeLimits) as (keyof CascadeInputs)[]) {
    const value = input[key];
    const limit = cascadeLimits[key];
    if (!Number.isFinite(value) || !Number.isInteger(value) || value < limit.min || value > limit.max) {
      throw new RangeError(`Invalid cascade input: ${key}`);
    }
  }
  const informationWaitDays = Math.ceil(input.informationWaitHours / 24);
  const effectiveReceiptDay = input.receiptDay + input.receiptDelay + informationWaitDays;
  // A single receipt within a seven-day horizon: later multiples cannot occur.
  const fuel = simulateFuel({
    initialStock: input.initialStock, dailyDemand: input.fuelDemand,
    capacity: cascadeSource.fuelCapacity, days: 7,
    replenishmentEnabled: input.receiptAmount > 0,
    replenishmentEvery: effectiveReceiptDay,
    replenishmentAmount: input.receiptAmount,
  });
  // simulateFuel schedules periodic receipts. Keep exactly one receipt here by
  // evaluating individual days with the same inventory rules.
  let stock = input.initialStock;
  const fleetRatio = (cascadeSource.fleet - input.unavailableVehicles) / cascadeSource.fleet;
  const rows = cascadeSource.waterDemand.map((waterDemand, i) => {
    const day = i + 1;
    const balance = simulateFuel({
      initialStock: stock, dailyDemand: input.fuelDemand,
      capacity: cascadeSource.fuelCapacity, days: 1,
      replenishmentEnabled: day === effectiveReceiptDay && input.receiptAmount > 0,
      replenishmentEvery: 1, replenishmentAmount: input.receiptAmount,
    });
    const fuelDay = balance.rows[0];
    if (!fuelDay) throw new Error("Missing fuel balance");
    stock = fuelDay.closing;
    const fuelRatio = input.fuelDemand === 0 ? 1 : fuelDay.served / input.fuelDemand;
    const fuelFactor = 1 - (input.fuelDependencyPct / 100) * (1 - fuelRatio);
    const transportRatio = fleetRatio * fuelFactor;
    const waterCapacity = cascadeSource.waterCapacity * transportRatio;
    const waterDelivered = Math.min(waterDemand, waterCapacity);
    return { ...fuelDay, fuelRatio, fleetRatio, transportRatio, waterDemand,
      waterCapacity, waterDelivered, waterUnmet: waterDemand - waterDelivered };
  });
  return {
    rows, informationWaitDays, effectiveReceiptDay,
    availableVehicles: cascadeSource.fleet - input.unavailableVehicles,
    totalWaterDemand: rows.reduce((n, r) => n + r.waterDemand, 0),
    totalWaterDelivered: rows.reduce((n, r) => n + r.waterDelivered, 0),
    totalWaterUnmet: rows.reduce((n, r) => n + r.waterUnmet, 0),
    totalFuelUnmet: rows.reduce((n, r) => n + r.unmet, 0),
    totalRejectedReceipt: rows.reduce((n, r) => n + r.rejectedReceipt, 0),
    firstWaterShortage: rows.find(r => r.waterUnmet > 0)?.day ?? null,
    firstFuelShortage: rows.find(r => r.unmet > 0)?.day ?? null,
    averageTransportPct: rows.reduce((n, r) => n + r.transportRatio * 100, 0) / rows.length,
    finalStock: stock,
  };
}

/** Same inventory assumptions, without the three injected disruptions. */
export function cascadeBaseline(input: CascadeInputs): CascadeInputs {
  return { ...input, receiptDelay: 0, unavailableVehicles: 0, informationWaitHours: 0 };
}