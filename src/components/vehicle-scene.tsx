import {
  Component,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  Lightformer,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Box3, Color, Mesh, MeshStandardMaterial, Object3D, SkinnedMesh, Vector3 } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { systemState, type SystemId, type Vehicle } from "@/lib/vehicle-systems";
import type { EquipmentId, EquipmentProfile } from "@/lib/army-equipment";

type Palette = Record<
  | "background"
  | "grid"
  | "ink"
  | "fill"
  | "body"
  | "rubber"
  | "steel"
  | "ok"
  | "warn"
  | "bad"
  | "selected",
  string
>;
type Command = { action: "reset" | "in" | "out"; sequence: number };
type Props = {
  vehicle: Vehicle;
  selected: SystemId;
  onSelect: (id: SystemId) => void;
  profile: EquipmentProfile;
};

const CAMERA_DEFAULT_POS: [number, number, number] = [5.4, 3.2, 6.2];
const CAMERA_TARGET: [number, number, number] = [0, 0.9, 0];

const MODEL_URLS: Record<EquipmentId, string> = {
  source: "/models/maintenance-tank.glb",
  k2: "/models/k2.glb",
  k808: "/models/k808.glb",
  k9: "/models/k9.glb",
};

function resolveSystemFromObject(object: Object3D | null, isSource: boolean): SystemId {
  let cursor: Object3D | null = object;
  while (cursor) {
    const match = /sys_(hull|engine|powertrain|suspension|armament)/i.exec(cursor.name);
    if (match?.[1]) return match[1].toLowerCase() as SystemId;
    if (isSource && /trackmesh/i.test(cursor.name)) return "suspension";
    cursor = cursor.parent;
  }
  return "hull";
}

class ModelBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function CameraRig({ command }: { command: Command }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, invalidate } = useThree();
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    if (command.action === "reset") {
      camera.position.set(...CAMERA_DEFAULT_POS);
      orbit.target.set(...CAMERA_TARGET);
    } else {
      const offset = camera.position.clone().sub(orbit.target);
      const distance = Math.max(
        3.6,
        Math.min(13.5, offset.length() * (command.action === "in" ? 0.8 : 1.25)),
      );
      camera.position.copy(orbit.target).add(offset.setLength(distance));
    }
    orbit.update();
    invalidate();
  }, [command, camera, invalidate]);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={CAMERA_TARGET}
      minDistance={3.6}
      maxDistance={13.5}
      maxPolarAngle={Math.PI / 2 - 0.03}
      enablePan={false}
      enableDamping={false}
    />
  );
}

function GlbVehicle({
  profile,
  vehicle,
  selected,
  onSelect,
  palette,
  onReady,
}: Props & { palette: Palette; onReady: () => void }) {
  const isSource = profile.id === "source";
  const url = MODEL_URLS[profile.id];
  const { scene } = useGLTF(url, false);

  const model = useMemo(() => {
    const root = clone(scene);
    root.updateMatrixWorld(true);
    root.traverse((node) => {
      if (node instanceof SkinnedMesh) {
        node.skeleton.update();
        node.computeBoundingBox();
      }
    });
    const box = new Box3().setFromObject(root);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const targetSpan = profile.id === "k9" ? 5.6 : profile.id === "k2" ? 5.2 : 4.7;
    const scale = targetSpan / Math.max(size.x, size.y, size.z);
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    root.traverse((node) => {
      if (node instanceof Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.material = Array.isArray(node.material)
          ? node.material.map((material) => material.clone())
          : node.material.clone();
      }
    });
    return root;
  }, [scene, profile.id]);

  const { invalidate } = useThree();

  useLayoutEffect(() => {
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const sysId = resolveSystemFromObject(node, isSource);
      const flag = profile.systems.find((s) => s.id === sysId)?.flag ?? null;
      const state = isSource && sysId !== "suspension" ? "ok" : systemState(vehicle, flag);
      const isSelected = selected === sysId;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (!(material instanceof MeshStandardMaterial)) continue;
        if (isSelected) {
          material.emissive.set(palette.selected);
          material.emissiveIntensity = 0.24;
        } else if (state !== "ok") {
          material.emissive.set(palette[state]);
          material.emissiveIntensity = 0.24;
        } else {
          material.emissive.set("#000000");
          material.emissiveIntensity = 0;
        }
        if (isSource) {
          material.roughness = sysId === "suspension" ? 0.85 : 0.62;
          material.metalness = sysId === "suspension" ? 0.15 : 0.28;
        }
      }
    });
    invalidate();
  }, [model, palette, selected, vehicle, profile.systems, isSource, invalidate]);

  useEffect(
    () => () => {
      document.body.style.cursor = "auto";
      model.traverse((node) => {
        if (node instanceof Mesh) {
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.forEach((material) => material.dispose());
        }
      });
    },
    [model],
  );

  const announced = useRef(false);
  useFrame(() => {
    if (!announced.current) {
      announced.current = true;
      requestAnimationFrame(onReady);
    }
  });

  return (
    <group>
      <primitive
        object={model}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onSelect(resolveSystemFromObject(event.object, isSource));
        }}
      />
    </group>
  );
}

function readVehiclePalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(`--vehicle-${name}`).trim();
  return {
    background: token("background"),
    grid: token("grid"),
    ink: token("ink"),
    fill: token("fill"),
    body: token("body"),
    rubber: token("rubber"),
    steel: token("steel"),
    ok: token("ok"),
    warn: token("warn"),
    bad: token("bad"),
    selected: token("selected"),
  };
}

function ThemeInvalidate({ palette }: { palette: Palette }) {
  const { invalidate } = useThree();
  useEffect(() => {
    invalidate();
  }, [palette, invalidate]);
  return null;
}

export default function VehicleScene(props: Props) {
  const [palette, setPalette] = useState<Palette | null>(null);
  const [available, setAvailable] = useState(true);
  const [modelStatus, setModelStatus] = useState<"loading" | "ready" | "error">("loading");
  const ready = modelStatus === "ready";
  const [command, setCommand] = useState<Command>({ action: "reset", sequence: 0 });
  useEffect(() => {
    const test = document.createElement("canvas");
    const context = test.getContext("webgl2");
    if (!context) {
      setAvailable(false);
      return;
    }
    context.getExtension("WEBGL_lose_context")?.loseContext();
    const syncPalette = () => setPalette(readVehiclePalette());
    syncPalette();
    const observer = new MutationObserver(syncPalette);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  if (!available) {
    return (
      <div className="flex h-[380px] items-center justify-center bg-background p-6 text-sm text-muted-foreground">
        이 브라우저에서는 3D 표시를 사용할 수 없습니다. 차량·계통별 지표는 아래에서 확인할 수
        있습니다.
      </div>
    );
  }
  const run = (action: Command["action"]) =>
    setCommand((previous) => ({ action, sequence: previous.sequence + 1 }));
  return (
    <div
      className="relative h-[380px] min-w-0 overflow-hidden xl:h-[450px]"
      data-scene-ready={ready ? "true" : undefined}
      aria-label={`${props.profile.name} 합성 3D 정비 뷰`}
    >
      {palette && (
        <Canvas
          shadows
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ position: CAMERA_DEFAULT_POS, fov: 34 }}
          gl={{ antialias: true }}
          onCreated={({ gl }) => {
            gl.domElement.setAttribute("aria-label", "회전·확대 가능한 군용 차량 3D 모델");
          }}
        >
          <color attach="background" args={[palette.background]} />
          <hemisphereLight args={[palette.ink, palette.grid, 0.9]} />
          <directionalLight
            position={[6, 9, 5]}
            intensity={2.4}
            color={palette.ink}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-near={1}
            shadow-camera-far={24}
            shadow-camera-left={-5}
            shadow-camera-right={5}
            shadow-camera-top={5}
            shadow-camera-bottom={-5}
            shadow-bias={-0.0004}
          />
          <directionalLight position={[-6, 4, -5]} intensity={1.1} color={palette.fill} />
          <Environment resolution={128}>
            <Lightformer
              intensity={2.1}
              position={[0, 6, 0]}
              rotation-x={-Math.PI / 2}
              scale={[12, 12, 1]}
            />
            <Lightformer
              intensity={1.6}
              color={palette.fill}
              position={[-6, 2.5, 2]}
              rotation-y={Math.PI / 2}
              scale={[9, 3.5, 1]}
            />
            <Lightformer
              intensity={1.2}
              color={palette.ink}
              position={[6, 2, -4]}
              rotation-y={-Math.PI / 2}
              scale={[8, 3, 1]}
            />
          </Environment>
          <Grid
            position={[0, -0.02, 0]}
            args={[20, 20]}
            cellSize={0.5}
            sectionSize={2.5}
            cellColor={new Color(palette.grid)}
            sectionColor={new Color(palette.grid)}
            fadeDistance={18}
            fadeStrength={2}
            infiniteGrid
          />
          <ContactShadows
            key={`${props.profile.id}-${palette.background}`}
            position={[0, 0.005, 0]}
            opacity={0.45}
            scale={11}
            blur={1.9}
            far={4}
            frames={1}
            resolution={256}
          />
          <ModelBoundary onError={() => setModelStatus("error")}>
            <Suspense fallback={null}>
              <GlbVehicle {...props} palette={palette} onReady={() => setModelStatus("ready")} />
            </Suspense>
          </ModelBoundary>
          <CameraRig command={command} />
          <ThemeInvalidate palette={palette} />
        </Canvas>
      )}
      {props.profile.id === "source" && ready && (
        <div className="absolute bottom-10 left-3 flex gap-2">
          <Button
            size="sm"
            variant={props.selected === "engine" ? "default" : "outline"}
            onClick={() => props.onSelect("engine")}
            title="엔진·냉각 계통 — 가상 위치"
          >
            엔진 · 가상
          </Button>
          <Button
            size="sm"
            variant={props.selected === "powertrain" ? "default" : "outline"}
            onClick={() => props.onSelect("powertrain")}
            title="변속·구동 계통 — 가상 위치"
          >
            변속 · 가상
          </Button>
        </div>
      )}
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {modelStatus === "error"
            ? "3D 모델을 불러오지 못했습니다. 아래에서 계통별 지표를 확인하세요."
            : "차량 모델 불러오는 중…"}
        </div>
      )}
      <div className="pointer-events-none absolute left-3 top-3 font-mono text-xs text-muted-foreground">
        3D / {props.profile.id === "source" ? "GENERIC TANK" : props.profile.id.toUpperCase()}
        <br />
        {props.profile.id === "source"
          ? "외형 참조 · 특정 차종 아님"
          : "BLENDER 개념 형상 · 정밀 CAD 아님"}
      </div>
      <div className="absolute right-3 top-3 flex gap-1">
        <Button
          size="icon"
          variant="outline"
          aria-label="3D 확대"
          title="확대"
          onClick={() => run("in")}
          disabled={!ready}
        >
          <ZoomIn />
        </Button>
        <Button
          size="icon"
          variant="outline"
          aria-label="3D 축소"
          title="축소"
          onClick={() => run("out")}
          disabled={!ready}
        >
          <ZoomOut />
        </Button>
        <Button
          size="icon"
          variant="outline"
          aria-label="3D 시점 초기화"
          title="시점 초기화"
          onClick={() => run("reset")}
          disabled={!ready}
        >
          <RotateCcw />
        </Button>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 font-mono text-xs text-muted-foreground">
        {props.profile.id === "source" ? "QUATERNIUS · CC0" : "BLENDER 4.2 · GLB"} / SYNTHETIC
        REVIEW
      </div>
    </div>
  );
}
