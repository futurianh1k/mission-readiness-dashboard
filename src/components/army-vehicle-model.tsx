import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { systemState, type SystemId, type Vehicle } from "@/lib/vehicle-systems";
import type { EquipmentProfile } from "@/lib/army-equipment";

type Props = {
  profile: EquipmentProfile; vehicle: Vehicle; selected: SystemId;
  onSelect: (id: SystemId) => void; onReady: () => void;
  palette: Record<"body" | "rubber" | "steel" | "ok" | "warn" | "bad" | "selected", string>;
};

// Procedural silhouettes distinguish equipment categories; these are NOT OEM/CAD geometry.
export function ArmyVehicleModel({ profile, vehicle, selected, onSelect, palette, onReady }: Props) {
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); onReady(); }, [invalidate, onReady]);
  const wheeled = profile.id === "k808";
  const artillery = profile.id === "k9";
  const material = (id: SystemId) => {
    const state = systemState(vehicle, profile.systems.find(s => s.id === id)?.flag ?? null);
    return <meshStandardMaterial color={id === "suspension" ? palette.rubber : id === "hull" ? palette.body : palette.steel} roughness={0.7}
      emissive={selected === id ? palette.selected : palette[state]} emissiveIntensity={selected === id ? 0.24 : state === "ok" ? 0 : 0.16} />;
  };
  const click = (id: SystemId) => (event: { stopPropagation: () => void }) => { event.stopPropagation(); onSelect(id); };
  return <group>
    <mesh position={[0, 0.82, 0]} onClick={click("hull")}><boxGeometry args={[3.8, 0.65, 1.9]} />{material("hull")}</mesh>
    <mesh position={[-1.25, 1.18, 0]} onClick={click("engine")}><boxGeometry args={[1.05, 0.18, 1.65]} />{material("engine")}</mesh>
    <mesh position={[1.48, 0.74, 0]} onClick={click("powertrain")}><boxGeometry args={[0.5, 0.5, 1.75]} />{material("powertrain")}</mesh>
    {[-1, 1].map(side => <group key={side}>
      {!wheeled && <mesh position={[0, 0.4, side * 1.04]} onClick={click("suspension")}><boxGeometry args={[3.8, 0.62, 0.4]} />{material("suspension")}</mesh>}
      {Array.from({ length: wheeled ? 4 : 6 }, (_, i) => <mesh key={i} position={[(i - (wheeled ? 1.5 : 2.5)) * (wheeled ? 0.94 : 0.6), 0.45, side * 1.16]} rotation={[Math.PI / 2, 0, 0]} onClick={click("suspension")}>
        <cylinderGeometry args={[wheeled ? 0.44 : 0.26, wheeled ? 0.44 : 0.26, wheeled ? 0.28 : 0.15, 20]} />{material("suspension")}
      </mesh>)}
    </group>)}
    {wheeled ? <>
      <mesh position={[-0.2, 1.38, 0]} onClick={click("hull")}><boxGeometry args={[2.9, 0.48, 1.68]} />{material("hull")}</mesh>
      <mesh position={[0.8, 1.7, 0]} onClick={click("armament")}><boxGeometry args={[0.55, 0.18, 0.55]} />{material("armament")}</mesh>
    </> : <>
      <mesh position={[-0.25, artillery ? 1.65 : 1.4, 0]} onClick={click("armament")}><boxGeometry args={[artillery ? 1.9 : 1.65, artillery ? 1 : 0.55, 1.5]} />{material("armament")}</mesh>
      <mesh position={[1.6, artillery ? 1.85 : 1.45, 0]} rotation={[0, 0, -Math.PI / 2]} onClick={click("armament")}><cylinderGeometry args={[0.09, 0.12, artillery ? 3 : 2.5, 16]} />{material("armament")}</mesh>
    </>}
  </group>;
}