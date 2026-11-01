import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { systemState, vehicleSystems } from "@/lib/vehicle-systems";

describe("synthetic maintenance review mapping", () => {
  it("maps the three existing sensor flags to their demonstration systems", () => {
    expect(vehicleSystems.find(s => s.id === "engine")?.flag).toBe("온도 상승 패턴");
    expect(vehicleSystems.find(s => s.id === "powertrain")?.flag).toBe("변속 유압 저하");
    expect(vehicleSystems.find(s => s.id === "suspension")?.flag).toBe("진동 이상");
  });
  it("prioritizes a flagged vehicle below 17 days and warns at the boundary", () => {
    const vehicle = data.scenario2.top10_vehicles[0];
    if (!vehicle) throw new Error("K2117 fixture missing");
    expect(systemState(vehicle, "변속 유압 저하")).toBe("bad");
    expect(systemState({ ...vehicle, rul_days_est: 17 }, "변속 유압 저하")).toBe("warn");
  });
  it("does not infer an unreported fault or component lifetime", () => {
    const vehicle = data.scenario2.top10_vehicles[0];
    if (!vehicle) throw new Error("K2117 fixture missing");
    expect(systemState(vehicle, "온도 상승 패턴")).toBe("ok");
    expect(systemState(vehicle, null)).toBe("ok");
    expect(vehicle.rul_days_est).toBe(15);
    expect(vehicle.rul_hours).toBe(120.2);
  });
});