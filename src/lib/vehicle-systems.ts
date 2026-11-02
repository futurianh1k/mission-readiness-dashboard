import type { data } from "@/lib/data";

export type Vehicle = (typeof data.scenario2.top10_vehicles)[number];
export type SystemId = "powertrain" | "engine" | "suspension" | "hull" | "armament";
export type SystemState = "ok" | "warn" | "bad";

// Synthetic review mapping, not a manufacturer's component or sensor model.
export const vehicleSystems: { id: SystemId; name: string; flag: string | null }[] = [
  { id: "engine", name: "엔진·냉각 계통", flag: "온도 상승 패턴" },
  { id: "powertrain", name: "변속·구동 계통", flag: "변속 유압 저하" },
  { id: "suspension", name: "현수·궤도 계통", flag: "진동 이상" },
  { id: "hull", name: "차체·포탑", flag: null },
];

export function systemState(vehicle: Vehicle, flag: string | null): SystemState {
  if (!flag || !vehicle.sensor_flags.includes(flag)) return "ok";
  return vehicle.rul_days_est < 17 ? "bad" : "warn";
}

export const systemStateLabel = { ok: "연결된 경고 없음", warn: "주의", bad: "점검 우선" };