/** Browser-safe, deterministic illustrative inventory balance; not an operational model. */
export interface FuelInputs {
  initialStock: number;
  dailyDemand: number;
  days: number;
  capacity: number;
  replenishmentEnabled: boolean;
  replenishmentEvery: number;
  replenishmentAmount: number;
}

export interface FuelDay {
  day: number;
  opening: number;
  plannedReceipt: number;
  acceptedReceipt: number;
  rejectedReceipt: number;
  demand: number;
  served: number;
  unmet: number;
  closing: number;
}

export const fuelLimits = {
  initialStock: { min: 0, max: 3000000, step: 10000 },
  dailyDemand: { min: 0, max: 120000, step: 100 },
  days: { min: 1, max: 60, step: 1 },
  capacity: { min: 1, max: 3000000, step: 10000 },
  replenishmentEvery: { min: 1, max: 60, step: 1 },
  replenishmentAmount: { min: 0, max: 3000000, step: 10000 },
} as const;

export function simulateFuel(input: FuelInputs) {
  for (const key of Object.keys(fuelLimits) as (keyof typeof fuelLimits)[]) {
    const value = input[key];
    const { min, max } = fuelLimits[key];
    if (!Number.isFinite(value) || !Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(`Invalid fuel input: ${key}`);
    }
  }
  if (input.initialStock > input.capacity) throw new RangeError("Initial stock exceeds capacity");
  const rows: FuelDay[] = [];
  let stock = input.initialStock;
  for (let day = 1; day <= input.days; day++) {
    const opening = stock;
    // First receipt occurs at the START of D+every, not at D+0 or D+1.
    const plannedReceipt = input.replenishmentEnabled && day % input.replenishmentEvery === 0
      ? input.replenishmentAmount : 0;
    const acceptedReceipt = Math.min(plannedReceipt, input.capacity - opening);
    const available = opening + acceptedReceipt;
    const served = Math.min(input.dailyDemand, available);
    stock = available - served;
    rows.push({ day, opening, plannedReceipt, acceptedReceipt,
      rejectedReceipt: plannedReceipt - acceptedReceipt,
      demand: input.dailyDemand, served, unmet: input.dailyDemand - served, closing: stock });
  }
  return {
    rows,
    firstDepletionDay: rows.find(row => row.closing === 0)?.day ?? null,
    firstShortageDay: rows.find(row => row.unmet > 0)?.day ?? null,
    totalDemand: input.dailyDemand * input.days,
    totalAccepted: rows.reduce((sum, row) => sum + row.acceptedReceipt, 0),
    totalRejected: rows.reduce((sum, row) => sum + row.rejectedReceipt, 0),
    totalServed: rows.reduce((sum, row) => sum + row.served, 0),
    totalUnmet: rows.reduce((sum, row) => sum + row.unmet, 0),
    finalStock: stock,
  };
}