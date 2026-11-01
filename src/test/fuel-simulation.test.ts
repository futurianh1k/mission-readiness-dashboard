import { describe, expect, it } from "vitest";
import { data, fuelOverflow } from "@/lib/data";
import { simulateFuel, type FuelInputs } from "@/lib/fuel-simulation";

const base: FuelInputs = { initialStock: 320000, capacity: 320000, dailyDemand: 60800,
  days: 30, replenishmentEnabled: false, replenishmentEvery: 7, replenishmentAmount: 200000 };

describe("illustrative daily fuel balance", () => {
  it("preserves the original 30-day demand and capacity comparison", () => {
    for (const name of Object.keys(data.scenario4.daily_by_scenario) as (keyof typeof data.scenario4.daily_by_scenario)[]) {
      const daily = data.scenario4.daily_by_scenario[name];
      expect(fuelOverflow(daily, 30, 320000).overflow).toBe(data.scenario4["30d_overflow_L"][name]);
      expect(simulateFuel({ ...base, dailyDemand: daily }).totalDemand).toBe(data.scenario4.cumulative[name]["D+30일"]);
    }
  });
  it("runs out on day 6 with a 44800 L unmet demand for the original middle rate", () => {
    const result = simulateFuel(base);
    expect(result.firstDepletionDay).toBe(6);
    expect(result.firstShortageDay).toBe(6);
    expect(result.rows[5]).toMatchObject({ opening: 16000, served: 16000, unmet: 44800, closing: 0 });
    expect(result.totalUnmet).toBe(1504000);
  });
  it("delivers first at the start of day 7 and never carries past unmet demand forward", () => {
    const result = simulateFuel({ ...base, replenishmentEnabled: true });
    expect(result.rows.slice(0, 6).every(row => row.plannedReceipt === 0)).toBe(true);
    expect(result.rows[6]).toMatchObject({ opening: 0, acceptedReceipt: 200000, demand: 60800, served: 60800, unmet: 0, closing: 139200 });
  });
  it("caps receipts before consumption and counts rejected receipts separately", () => {
    const result = simulateFuel({ ...base, days: 1, replenishmentEnabled: true, replenishmentEvery: 1, initialStock: 300000 });
    expect(result.rows[0]).toMatchObject({ acceptedReceipt: 20000, rejectedReceipt: 180000, closing: 259200 });
  });
  it("distinguishes exact depletion from the first unmet demand", () => {
    const result = simulateFuel({ ...base, initialStock: 121600, days: 3 });
    expect(result.firstDepletionDay).toBe(2);
    expect(result.firstShortageDay).toBe(3);
  });
  it("keeps zero demand, empty stock, and replenishment recovery well defined", () => {
    expect(simulateFuel({ ...base, dailyDemand: 0 }).firstDepletionDay).toBeNull();
    expect(simulateFuel({ ...base, initialStock: 0 }).firstShortageDay).toBe(1);
    const recovery = simulateFuel({ ...base, initialStock: 0, days: 1, replenishmentEnabled: true, replenishmentEvery: 1 });
    expect(recovery.firstShortageDay).toBeNull();
    expect(recovery.finalStock).toBe(139200);
  });
  it("conserves inventory and demand on every day", () => {
    const result = simulateFuel({ ...base, replenishmentEnabled: true, replenishmentEvery: 2 });
    for (const row of result.rows) {
      expect(row.opening + row.acceptedReceipt - row.served).toBe(row.closing);
      expect(row.served + row.unmet).toBe(row.demand);
      expect(row.acceptedReceipt + row.rejectedReceipt).toBe(row.plannedReceipt);
      expect(row.closing).toBeGreaterThanOrEqual(0);
      expect(row.closing).toBeLessThanOrEqual(base.capacity);
    }
    expect(base.initialStock + result.totalAccepted - result.totalServed).toBe(result.finalStock);
  });
  it("rejects invalid or over-capacity initial inputs instead of silently changing them", () => {
    expect(() => simulateFuel({ ...base, initialStock: 320001 })).toThrow(RangeError);
    expect(() => simulateFuel({ ...base, days: 0 })).toThrow(RangeError);
    expect(() => simulateFuel({ ...base, dailyDemand: NaN })).toThrow(RangeError);
    expect(() => simulateFuel({ ...base, replenishmentEvery: 1.5 })).toThrow(RangeError);
  });
});