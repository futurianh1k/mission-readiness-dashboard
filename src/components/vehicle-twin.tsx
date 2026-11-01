import { lazy, Suspense, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Box, Cog, Activity, Shield, Wrench } from "lucide-react";
import { Note, StatusTag } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { data } from "@/lib/data";
import { vehicleSystems, systemState, systemStateLabel, type SystemId } from "@/lib/vehicle-systems";

const VehicleScene = lazy(() => import("@/components/vehicle-scene"));
const icons = { engine: Activity, powertrain: Cog, suspension: Wrench, hull: Shield };
const stateClasses = { ok: "text-ok", warn: "text-warning", bad: "text-destructive" };
const Loading = () => <div className="flex h-[360px] items-center justify-center bg-background text-sm text-muted-foreground xl:h-[420px]">3D 차량 준비 중…</div>;

export function VehicleTwin() {
  const list = data.scenario2.top10_vehicles;
  const [vid, setVid] = useState(list[0]?.vehicle_no ?? "");
  const [sid, setSid] = useState<SystemId>("powertrain");
  const vehicle = list.find(x => x.vehicle_no === vid);
  const system = vehicleSystems.find(x => x.id === sid);
  if (!vehicle || !system) return <p>표시할 차량이 없습니다.</p>;
  const state = systemState(vehicle, system.flag);

  return (
    <div className="space-y-4">
      <div className="grid min-w-0 gap-4 xl:grid-cols-[140px_minmax(0,1fr)_240px]">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Box className="size-3.5" />위험 상위 10대</div>
          <div className="flex gap-1 overflow-x-auto pb-1 xl:flex-col" role="group" aria-label="차량 선택">
            {list.map(x => (
              <Button key={x.vehicle_no} variant={x.vehicle_no === vid ? "secondary" : "ghost"} size="sm" aria-pressed={x.vehicle_no === vid} aria-label={`차량 ${x.vehicle_no}`} onClick={() => setVid(x.vehicle_no)} className="shrink-0 justify-between gap-3 font-mono">
                <span>{x.vehicle_no}</span><span className="text-warning">{x.risk_score.toFixed(2)}</span>
              </Button>
            ))}
          </div>
        </div>
        <div className="min-w-0">
          <ClientOnly fallback={<Loading />}><Suspense fallback={<Loading />}><VehicleScene vehicle={vehicle} selected={sid} onSelect={setSid} /></Suspense></ClientOnly>
          <div className="grid grid-cols-2 gap-1 border-t pt-2 sm:grid-cols-4" role="group" aria-label="계통 선택">
            {vehicleSystems.map(item => {
              const Icon = icons[item.id];
              const value = systemState(vehicle, item.flag);
              return <Button key={item.id} size="sm" variant={item.id === sid ? "secondary" : "ghost"} aria-pressed={item.id === sid} onClick={() => setSid(item.id)} className="h-auto min-h-10 flex-col gap-1 whitespace-normal px-1 py-2 text-[11px]">
                <span className="flex items-center gap-1"><Icon className={stateClasses[value]} />{item.name}</span>
                <span className={`${stateClasses[value]} text-[10px]`}>{systemStateLabel[value]}</span>
              </Button>;
            })}
          </div>
        </div>
        <div className="border-t pt-4 xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0" aria-live="polite">
          <p className="font-mono text-xs text-muted-foreground">{vehicle.vehicle_no} · DEMO</p>
          <h3 className="mt-1 text-base font-semibold">{system.name}</h3>
          <div className="my-3"><StatusTag status={state} label={systemStateLabel[state]} /></div>
          <dl className="grid grid-cols-2 gap-x-2 gap-y-3 font-mono text-xs">
            <dt className="text-muted-foreground">위험 점수</dt><dd>{vehicle.risk_score.toFixed(3)}</dd>
            <dt className="text-muted-foreground">등급</dt><dd>{vehicle.grade}</dd>
            <dt className="text-muted-foreground">엔진시간</dt><dd>{vehicle.engine_hours.toLocaleString("ko-KR")} h</dd>
            <dt className="text-muted-foreground">차량 RUL</dt><dd>{vehicle.rul_hours} h<br />{vehicle.rul_days_est}일</dd>
          </dl>
          <p className="mb-2 mt-4 text-xs text-muted-foreground">차량 잔여수명 · 30일 기준</p>
          <progress max={30} value={Math.min(30, vehicle.rul_days_est)} aria-label="차량 잔여수명" className="h-2 w-full accent-warning" />
          <p className="mt-4 text-xs text-muted-foreground">선택 계통 연결 경고</p>
          <p className="mt-1 text-sm">{system.flag && vehicle.sensor_flags.includes(system.flag) ? system.flag : "연결된 센서 경고 없음"}</p>
          <p className="mt-4 text-xs text-muted-foreground">차량 센서 플래그</p>
          <p className="mt-1 text-xs leading-relaxed">{vehicle.sensor_flags.join(" · ")}</p>
        </div>
      </div>
      <Note title="합성 데이터 · 외형과 계통 연결은 예시입니다">
        공개 전차 모델을 모든 합성 차량에 공통 표시합니다. 실제 장갑차 형상이나 특정 차종이 아닙니다. 엔진·변속 표시는 내부 형상이 없는 가상 위치이며, 센서→계통 연결은 데모 가정입니다. RUL은 차량 전체 추정값으로 부위별 수명이 아닙니다. 경고 없음은 정상 판정을 의미하지 않습니다.
      </Note>
    </div>
  );
}
