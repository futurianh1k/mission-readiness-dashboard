import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { equipmentProfiles, getEquipmentProfile, selectEquipment } from "@/lib/army-equipment";
import { systemState } from "@/lib/vehicle-systems";

describe("army multi-platform synthetic review", () => {
  it("preserves original ten vehicles without assigning a real model", () => {
    const original = getEquipmentProfile("source");
    expect(original.vehicles).toBe(data.scenario2.top10_vehicles);
    expect(original.vehicles).toHaveLength(10);
    expect(original.category).toBe("차종 미제공");
    expect(data.scenario2.n_grade_B).toBe(14);
    expect(data.scenario2.sim_breakdowns).toBe(5);
  });
  it("separates K2, K808 and K9 illustrative fleets from the source", () => {
    expect(equipmentProfiles.map(p => p.id)).toEqual(["source", "k2", "k808", "k9"]);
    for (const id of ["k2", "k808", "k9"] as const) {
      const profile = getEquipmentProfile(id);
      expect(profile.provenance).toBe("illustrative");
      expect(profile.vehicles).toHaveLength(3);
      for (const v of profile.vehicles) expect(data.scenario2.top10_vehicles.some(s => s.vehicle_no === v.vehicle_no)).toBe(false);
    }
  });
  it("uses category-specific sensor associations without cross-platform inference", () => {
    expect(getEquipmentProfile("k2").systems.find(s => s.id === "armament")?.flag).toBe("포탑 구동 이상");
    expect(getEquipmentProfile("k808").systems.find(s => s.id === "suspension")?.flag).toBe("차륜 진동 이상");
    expect(getEquipmentProfile("k808").systems.find(s => s.id === "armament")?.flag).toBe("제동 압력 저하");
    expect(getEquipmentProfile("k9").systems.find(s => s.id === "armament")?.flag).toBe("장전 구동 이상");
    const vehicle = getEquipmentProfile("k808").vehicles[0];
    if (!vehicle) throw new Error("Missing fixture");
    expect(systemState(vehicle, "제동 압력 저하")).toBe("bad");
    expect(systemState(vehicle, "진동 이상")).toBe("ok");
  });
  it("resets vehicle and system selection on category changes", () => {
    expect(selectEquipment("k9").vehicleId).toBe("DEMO-K9-01");
    expect(selectEquipment("k9").systemId).toBe("powertrain");
    expect(selectEquipment("source").vehicleId).toBe("K2117");
  });
});