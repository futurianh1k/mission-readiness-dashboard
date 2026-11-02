import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, Html, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import { Box3, Color, Mesh, MeshStandardMaterial, SkinnedMesh, Vector3 } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import tankModel from "@/assets/models/maintenance-tank.glb.asset.json";
import { systemState, type SystemId, type Vehicle } from "@/lib/vehicle-systems";
import type { EquipmentProfile } from "@/lib/army-equipment";
import { ArmyVehicleModel } from "@/components/army-vehicle-model";

type Palette = Record<"background" | "grid" | "ink" | "fill" | "ok" | "warn" | "bad" | "selected", string>;
type Command = { action: "reset" | "in" | "out"; sequence: number };
type Props = { vehicle: Vehicle; selected: SystemId; onSelect: (id: SystemId) => void; profile: EquipmentProfile };

class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (this.state.failed) return <Html center><p className="w-56 bg-background p-3 text-sm text-destructive">3D 모델을 불러오지 못했습니다. 페이지를 새로 열어 주세요.</p></Html>;
    return this.props.children;
  }
}

function CameraRig({ command }: { command: Command }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, invalidate } = useThree();
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    if (command.action === "reset") {
      camera.position.set(5, 3.5, 6);
      orbit.target.set(0, 0.85, 0);
    } else {
      const offset = camera.position.clone().sub(orbit.target);
      const distance = Math.max(4, Math.min(13, offset.length() * (command.action === "in" ? 0.8 : 1.25)));
      camera.position.copy(orbit.target).add(offset.setLength(distance));
    }
    orbit.update();
    invalidate();
  }, [command, camera, invalidate]);
  return <OrbitControls ref={controls} makeDefault target={[0, 0.85, 0]} minDistance={4} maxDistance={13} maxPolarAngle={Math.PI / 2 - 0.03} enablePan={false} enableDamping={false} />;
}

function Tank({ vehicle, selected, onSelect, palette, onReady }: Props & { palette: Palette; onReady: () => void }) {
  const { scene } = useGLTF(tankModel.url, false);
  const model = useMemo(() => {
    const root = clone(scene);
    root.updateMatrixWorld(true);
    root.traverse(node => {
      if (node instanceof SkinnedMesh) {
        node.skeleton.update();
        node.computeBoundingBox();
      }
    });
    const box = new Box3().setFromObject(root);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const scale = 4.5 / Math.max(size.x, size.y, size.z);
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    root.traverse(node => {
      if (node instanceof Mesh) {
        node.material = Array.isArray(node.material) ? node.material.map(material => material.clone()) : node.material.clone();
      }
    });
    return root;
  }, [scene]);
  const { invalidate } = useThree();
  useLayoutEffect(() => {
    model.traverse(node => {
      if (!(node instanceof Mesh)) return;
      const isTrack = /trackmesh/i.test(node.name + (node.parent?.name ?? ""));
      const state = isTrack ? systemState(vehicle, "진동 이상") : "ok";
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (!(material instanceof MeshStandardMaterial)) continue;
        material.emissive.set(isTrack && state !== "ok" ? palette[state] : palette.selected);
        material.emissiveIntensity = isTrack && state !== "ok" ? 0.24 : ((selected === "suspension" && isTrack) || (selected === "hull" && !isTrack)) ? 0.16 : 0;
        material.roughness = 0.72;
      }
    });
    invalidate();
  }, [model, palette, selected, vehicle, invalidate]);
  useEffect(() => () => {
    model.traverse(node => {
      if (node instanceof Mesh) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach(material => material.dispose());
      }
    });
  }, [model]);
  const announced = useRef(false);
  useFrame(() => {
    if (!announced.current) {
      announced.current = true;
      requestAnimationFrame(onReady);
    }
  });
  return (
    <group>
      <primitive object={model} onClick={(event: { stopPropagation: () => void; object: { name: string; parent: { name: string } | null } }) => {
        event.stopPropagation();
        onSelect(/trackmesh/i.test(event.object.name + (event.object.parent?.name ?? "")) ? "suspension" : "hull");
      }} />
      <Html position={[-1.2, 1.6, -0.45]} center zIndexRange={[10, 0]}>
        <Button size="sm" variant={selected === "engine" ? "default" : "outline"} onClick={() => onSelect("engine")} aria-pressed={selected === "engine"} title="엔진·냉각 계통 — 내부 형상 없음, 가상 위치">
          엔진 <span className="font-mono text-[9px]">가상</span>
        </Button>
      </Html>
      <Html position={[1.2, 0.65, 0.65]} center zIndexRange={[10, 0]}>
        <Button size="sm" variant={selected === "powertrain" ? "default" : "outline"} onClick={() => onSelect("powertrain")} aria-pressed={selected === "powertrain"} title="변속·구동 계통 — 내부 형상 없음, 가상 위치">
          변속 <span className="font-mono text-[9px]">가상</span>
        </Button>
      </Html>
    </group>
  );
}

export default function VehicleScene(props: Props) {
  const [palette, setPalette] = useState<Palette | null>(null);
  const [available, setAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const [command, setCommand] = useState<Command>({ action: "reset", sequence: 0 });
  useEffect(() => {
    const test = document.createElement("canvas");
    const context = test.getContext("webgl2") || test.getContext("webgl");
    if (!context) { setAvailable(false); return; }
    context.getExtension("WEBGL_lose_context")?.loseContext();
    const styles = getComputedStyle(document.documentElement);
    const token = (name: string) => styles.getPropertyValue(`--vehicle-${name}`).trim();
    setPalette({ background: token("background"), grid: token("grid"), ink: token("ink"), fill: token("fill"), ok: token("ok"), warn: token("warn"), bad: token("bad"), selected: token("selected") });
  }, []);
  if (!available) return <div className="flex h-[360px] items-center justify-center bg-background p-6 text-sm text-muted-foreground">이 브라우저에서는 3D 표시를 사용할 수 없습니다. 차량·계통별 지표는 아래에서 확인할 수 있습니다.</div>;
  const run = (action: Command["action"]) => setCommand(previous => ({ action, sequence: previous.sequence + 1 }));
  return (
    <div className="relative h-[360px] min-w-0 overflow-hidden xl:h-[420px]" data-scene-ready={ready ? "true" : undefined} aria-label={`${props.profile.name} 합성 3D 정비 뷰`}>
      {palette && <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [5, 3.5, 6], fov: 38 }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.domElement.setAttribute("aria-label", "회전·확대 가능한 전차 모델"); }}>
        <color attach="background" args={[palette.background]} />
        <ambientLight intensity={1.15} />
        <directionalLight position={[3, 7, 4]} intensity={2.5} color={palette.ink} />
        <Environment resolution={64}>
          <Lightformer intensity={2} position={[0, 5, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
          <Lightformer intensity={1.5} color={palette.fill} position={[-5, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        </Environment>
        <Grid position={[0, -0.03, 0]} args={[20, 20]} cellSize={0.5} sectionSize={2.5} cellColor={new Color(palette.grid)} sectionColor={new Color(palette.grid)} fadeDistance={18} fadeStrength={2} infiniteGrid />
        <ModelBoundary><Suspense fallback={null}>
          {props.profile.id === "source" ? <Tank {...props} palette={palette} onReady={() => setReady(true)} /> : <ArmyVehicleModel {...props} palette={palette} onReady={() => setReady(true)} />}
        </Suspense></ModelBoundary>
        <CameraRig command={command} />
      </Canvas>}
      {!ready && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">차량 모델 불러오는 중…</div>}
      <div className="absolute left-3 top-3 pointer-events-none font-mono text-[10px] text-muted-foreground">3D / {props.profile.id === "source" ? "GENERIC TANK" : props.profile.id.toUpperCase()}<br />{props.profile.id === "source" ? "외형 참조 · 특정 차종 아님" : "장비군 개념 형상 · 정밀 CAD 아님"}</div>
      <div className="absolute right-3 top-3 flex gap-1">
        <Button size="icon" variant="outline" aria-label="3D 확대" title="확대" onClick={() => run("in")} disabled={!ready}><ZoomIn /></Button>
        <Button size="icon" variant="outline" aria-label="3D 축소" title="축소" onClick={() => run("out")} disabled={!ready}><ZoomOut /></Button>
        <Button size="icon" variant="outline" aria-label="3D 시점 초기화" title="시점 초기화" onClick={() => run("reset")} disabled={!ready}><RotateCcw /></Button>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 font-mono text-[10px] text-muted-foreground">{props.profile.id === "source" ? "QUATERNIUS · CC0" : "MIL-LOGIX · PROCEDURAL"} / SYNTHETIC REVIEW</div>
    </div>
  );
}