import { getEquipmentProfile, type EquipmentId } from "@/lib/army-equipment";
import { systemState, systemStateLabel } from "@/lib/vehicle-systems";

export function maintenanceSummaryEvidence(id: EquipmentId) {
  const profile = getEquipmentProfile(id);
  return {
    equipmentId: profile.id,
    equipmentName: profile.name,
    provenance: profile.provenance,
    scope: profile.focus,
    vehicles: profile.vehicles.map(vehicle => ({
      vehicleId: vehicle.vehicle_no,
      sensorFlags: vehicle.sensor_flags,
      vehicleRulDays: vehicle.rul_days_est,
      vehicleRulHours: vehicle.rul_hours,
      systems: profile.systems.map(system => ({
        name: system.name,
        state: systemStateLabel[systemState(vehicle, system.flag)],
        linkedAlert: system.flag && vehicle.sensor_flags.includes(system.flag) ? system.flag : null,
      })),
    })),
    limitations: ["모든 수치는 합성 데모", "17일 기준과 센서 연결은 데모 가정", "차량 RUL은 부품 수명이 아님", "경고 없음은 정상 판정 아님", "정비 판단은 담당 정비관이 확인해야 함"],
  };
}