import { describe, expect, it } from "vitest";
import { cascadeBaseline, cascadeDefaults, cascadeSource, simulateCascade } from "@/lib/cascade-simulation";
import { data } from "@/lib/data";

describe("illustrative cross-scenario cascade", () => {
  it("preserves original seven-day water demand and source metrics", () => {
    const original = JSON.stringify(data);
    const result = simulateCascade(cascadeDefaults);
    expect(result.totalWaterDemand).toBe(481099);
    expect(result.rows.map(r => r.waterDemand)).toEqual([67244, 61948, 73161, 70375, 67120, 73356, 67895]);
    expect(result.rows.map(r => r.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(JSON.stringify(data)).toBe(original);
    expect(data.scenario3.otif_pct).toBe(75);
    expect(data.scenario5.sync_match_pct).toBe(80);
  });
  it("uses the same assumptions for baseline except injected disruptions", () => {
    const baseline = cascadeBaseline(cascadeDefaults);
    expect(baseline).toEqual({ ...cascadeDefaults, receiptDelay: 0, unavailableVehicles: 0, informationWaitHours: 0 });
    const result = simulateCascade(baseline);
    expect(result.totalWaterUnmet).toBe(0);
    expect(result.totalFuelUnmet).toBe(0);
    expect(result.averageTransportPct).toBe(100);
  });
  it("rounds hypothetical information waits up and excludes out-of-horizon receipts", () => {
    const result = simulateCascade(cascadeDefaults);
    expect(result.effectiveReceiptDay).toBe(8);
    expect(result.rows.reduce((s, r) => s + r.acceptedReceipt, 0)).toBe(0);
    expect(result.firstFuelShortage).toBe(6);
    expect(result.rows[5]?.unmet).toBe(44800);
    expect(simulateCascade({ ...cascadeDefaults, informationWaitHours: 1 }).informationWaitDays).toBe(1);
    expect(simulateCascade({ ...cascadeDefaults, informationWaitHours: 25 }).informationWaitDays).toBe(2);
  });
  it("accepts only one receipt before demand and separates overflow", () => {
    const result = simulateCascade({ ...cascadeBaseline(cascadeDefaults), receiptDay: 1 });
    expect(result.rows[0]?.acceptedReceipt).toBe(0);
    expect(result.totalRejectedReceipt).toBe(200000);
    expect(result.rows[1]?.plannedReceipt).toBe(0);
  });
  it("couples fuel fulfillment and fleet only through explicit linear assumptions", () => {
    const result = simulateCascade(cascadeDefaults);
    expect(result.availableVehicles).toBe(80);
    expect(result.rows[0]?.transportRatio).toBeCloseTo(80 / 106);
    expect(result.rows[5]?.transportRatio).toBeCloseTo((16000 / 60800) * (80 / 106));
    expect(result.rows[6]?.waterDelivered).toBe(0);
    const independent = simulateCascade({ ...cascadeBaseline(cascadeDefaults), initialStock: 0, receiptAmount: 0, fuelDependencyPct: 0 });
    expect(independent.totalWaterUnmet).toBe(0);
  });
  it("handles zero demand and zero fleet without negative quantities", () => {
    const noFuel = simulateCascade({ ...cascadeDefaults, fuelDemand: 0 });
    expect(noFuel.rows.every(r => r.fuelRatio === 1)).toBe(true);
    const noFleet = simulateCascade({ ...cascadeDefaults, unavailableVehicles: 106 });
    expect(noFleet.totalWaterDelivered).toBe(0);
    expect(noFleet.totalWaterUnmet).toBe(481099);
    for (const r of simulateCascade(cascadeDefaults).rows) {
      expect(r.opening + r.acceptedReceipt).toBe(r.served + r.closing);
      expect(r.waterDelivered + r.waterUnmet).toBeCloseTo(r.waterDemand);
      expect(r.closing).toBeGreaterThanOrEqual(0);
      expect(r.closing).toBeLessThanOrEqual(cascadeSource.fuelCapacity);
    }
  });
  it("rejects non-integer, non-finite and out-of-range assumptions", () => {
    for (const value of [-1, 107, 1.5, NaN, Infinity]) {
      expect(() => simulateCascade({ ...cascadeDefaults, unavailableVehicles: value })).toThrow(RangeError);
    }
    expect(() => simulateCascade({ ...cascadeDefaults, initialStock: 320001 })).toThrow(RangeError);
    expect(() => simulateCascade({ ...cascadeDefaults, receiptDay: 8 })).toThrow(RangeError);
  });
});