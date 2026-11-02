import { describe, expect, it } from "vitest";
import { maintenanceSummaryEvidence } from "@/lib/maintenance-summary";

describe("maintenance AI evidence", () => {
  it("summarizes K2 systems and alerts without mixing source vehicles", () => {
    const evidence = maintenanceSummaryEvidence("k2");
    expect(evidence.vehicles).toHaveLength(3);
    expect(evidence.vehicles[0]?.vehicleId).toBe("DEMO-K2-01");
    expect(evidence.vehicles[0]?.systems.find(s => s.name === "주포·포탑 구동")).toEqual({ name: "주포·포탑 구동", state: "점검 우선", linkedAlert: "포탑 구동 이상" });
  });
  it("keeps source RUL and scope rather than inventing component life", () => {
    const evidence = maintenanceSummaryEvidence("source");
    expect(evidence.vehicles).toHaveLength(10);
    expect(evidence.vehicles[0]?.vehicleRulHours).toBe(120.2);
    expect(evidence.vehicles[0]?.systems.find(s => s.name === "엔진·냉각 계통")?.state).toBe("연결된 경고 없음");
    expect(evidence.provenance).toBe("source");
  });
});