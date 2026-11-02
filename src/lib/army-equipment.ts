import { data } from "@/lib/data";
import { vehicleSystems, type SystemId, type Vehicle } from "@/lib/vehicle-systems";

export type EquipmentId = "source" | "k2" | "k808" | "k9";
export type EquipmentSystem = { id: SystemId; name: string; flag: string | null };
export type EquipmentProfile = {
  id: EquipmentId; name: string; category: string; provenance: "source" | "illustrative";
  systems: EquipmentSystem[]; vehicles: Vehicle[]; focus: string;
};

function sample(vehicle_no: string, risk_score: number, engine_hours: number, rul_days_est: number, sensor_flags: string[]): Vehicle {
  return { vehicle_no, risk_score, grade: "예시(미분류)", engine_hours, rul_days_est, rul_hours: rul_days_est * 8, sensor_flags };
}

// Author-created fixtures, not manufacturer data or a reclassification of the source fleet.
export const equipmentProfiles: EquipmentProfile[] = [
  { id: "source", name: "원본 장갑차 표본", category: "차종 미제공", provenance: "source", systems: vehicleSystems,
    vehicles: data.scenario2.top10_vehicles, focus: "원본 위험 상위 10대 · 전체 분석 표본 120대" },
  { id: "k2", name: "K2 전차", category: "궤도형 · 전차", provenance: "illustrative", focus: "구동·궤도·포탑 계통 검토 예시",
    systems: [...vehicleSystems.slice(0, 3), { id: "hull", name: "차체·포탑", flag: null }, { id: "armament", name: "주포·포탑 구동", flag: "포탑 구동 이상" }],
    vehicles: [sample("DEMO-K2-01", 0.72, 1180, 14, ["변속 유압 저하", "포탑 구동 이상"]), sample("DEMO-K2-02", 0.61, 960, 20, ["온도 상승 패턴"]), sample("DEMO-K2-03", 0.55, 740, 24, ["진동 이상"])] },
  { id: "k808", name: "K808 차륜장갑차", category: "차륜형 · 장갑차", provenance: "illustrative", focus: "타이어·제동·차륜 현수 계통 검토 예시",
    systems: [vehicleSystems[0], vehicleSystems[1], { id: "suspension", name: "차륜·현수 계통", flag: "차륜 진동 이상" }, { id: "hull", name: "차체", flag: null }, { id: "armament", name: "제동 계통", flag: "제동 압력 저하" }].filter((s): s is EquipmentSystem => Boolean(s)),
    vehicles: [sample("DEMO-K808-01", 0.69, 860, 16, ["차륜 진동 이상", "제동 압력 저하"]), sample("DEMO-K808-02", 0.58, 640, 22, ["변속 유압 저하"]), sample("DEMO-K808-03", 0.46, 520, 28, ["온도 상승 패턴"])] },
  { id: "k9", name: "K9 자주포", category: "궤도형 · 자주포", provenance: "illustrative", focus: "포 구동·장전·궤도 계통 검토 예시",
    systems: [...vehicleSystems.slice(0, 3), { id: "hull", name: "차체·포탑", flag: null }, { id: "armament", name: "포 구동·장전 계통", flag: "장전 구동 이상" }],
    vehicles: [sample("DEMO-K9-01", 0.74, 1420, 13, ["장전 구동 이상", "진동 이상"]), sample("DEMO-K9-02", 0.63, 1080, 19, ["온도 상승 패턴"]), sample("DEMO-K9-03", 0.51, 820, 25, ["변속 유압 저하"])] },
];

export function getEquipmentProfile(id: EquipmentId): EquipmentProfile {
  const profile = equipmentProfiles.find(p => p.id === id);
  if (!profile) throw new RangeError("Unknown equipment profile");
  return profile;
}

export function selectEquipment(id: EquipmentId) {
  const profile = getEquipmentProfile(id);
  return { profile, vehicleId: profile.vehicles[0]?.vehicle_no ?? "", systemId: "powertrain" as SystemId };
}