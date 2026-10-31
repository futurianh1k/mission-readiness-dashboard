import raw from "@/data/mock.json";

export const data = raw;
export const SOURCE_FILE = "모의_분석_결과_JSON.json";
export const AS_OF = "2026-11-01";

export const anomalyCount =
  data.anomaly_detection.consumption_anomalies.length + data.anomaly_detection.inventory_discrepancies.length;

/** 누적 소요 = 일 소요 × 일수, 초과분 = max(0, 누적 - 용량) */
export function fuelOverflow(daily: number, days: number, cap: number) {
  const cumulative = daily * days;
  return { cumulative, overflow: Math.max(0, cumulative - cap) };
}
