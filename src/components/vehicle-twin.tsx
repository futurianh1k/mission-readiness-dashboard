import { useState } from "react";
import { Note, StatusTag } from "@/components/kit";
import { data } from "@/lib/data";

type SysId = "powertrain" | "engine" | "suspension" | "hull";
type Vehicle = (typeof data.scenario2.top10_vehicles)[number];

// 가정: 센서 플래그 → 계통 매핑은 원본에 없어 데모용으로 정의
const SYSTEMS: { id: SysId; name: string; flag: string | null; x: number; y: number; w: number; h: number }[] = [
  { id: "engine", name: "엔진·냉각 계통", flag: "온도 상승 패턴", x: 300, y: 60, w: 120, h: 55 },
  { id: "powertrain", name: "변속·구동 계통", flag: "변속 유압 저하", x: 300, y: 118, w: 120, h: 40 },
  { id: "suspension", name: "현수·궤도 계통", flag: "진동 이상", x: 50, y: 165, w: 380, h: 50 },
  { id: "hull", name: "차체·포탑", flag: null, x: 60, y: 60, w: 235, h: 98 },
];

function sysState(v: Vehicle, flag: string | null): "bad" | "warn" | "ok" {
  if (!flag) return "ok";
  if (!v.sensor_flags.includes(flag)) return "ok";
  return v.rul_days_est < 17 ? "bad" : "warn";
}
const color = { ok: "var(--chart-2)", warn: "var(--warning)", bad: "var(--destructive)" };
const label = { ok: "정상", warn: "주의", bad: "점검 우선" };

export function VehicleTwin() {
  const list = data.scenario2.top10_vehicles;
  const [vid, setVid] = useState(list[0]?.vehicle_no ?? "");
  const [sid, setSid] = useState<SysId>("powertrain");
  const v = list.find((x) => x.vehicle_no === vid)!;
  const sys = SYSTEMS.find((s) => s.id === sid)!;
  const st = sysState(v, sys.flag);

  return (
    <div className="grid gap-4 lg:grid-cols-[180px_1fr_240px]">
      <div className="flex gap-1 overflow-x-auto lg:flex-col" role="listbox" aria-label="차량 선택">
        {list.map((x) => (
          <button
            key={x.vehicle_no}
            onClick={() => setVid(x.vehicle_no)}
            className={`flex shrink-0 items-center justify-between gap-2 rounded border px-2 py-1.5 text-left font-mono text-xs ${x.vehicle_no === vid ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}
          >
            <span>{x.vehicle_no}</span>
            <span>{x.risk_score.toFixed(2)}</span>
          </button>
        ))}
      </div>

      <div className="rounded border border-border bg-background/40 p-2">
        <svg viewBox="0 0 480 240" className="h-auto w-full" role="img" aria-label={`${v.vehicle_no} 부위별 상태도`}>
          <defs>
            <pattern id="vt-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M20 0H0V20" fill="none" stroke="var(--border)" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="480" height="240" fill="url(#vt-grid)" opacity="0.6" />
          {/* 실루엣 */}
          <path d="M40 160 L60 60 L420 60 L450 120 L440 160 Z" fill="var(--muted)" stroke="var(--muted-foreground)" strokeWidth="1" opacity="0.5" />
          <rect x="140" y="30" width="110" height="32" rx="4" fill="var(--muted)" stroke="var(--muted-foreground)" opacity="0.5" />
          <line x1="140" y1="42" x2="20" y2="38" stroke="var(--muted-foreground)" strokeWidth="4" />
          {[80, 140, 200, 260, 320, 380].map((cx) => (
            <circle key={cx} cx={cx} cy="190" r="17" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" />
          ))}
          {SYSTEMS.map((s) => {
            const state = sysState(v, s.flag);
            const on = s.id === sid;
            return (
              <g key={s.id} onClick={() => setSid(s.id)} className="cursor-pointer">
                <rect
                  x={s.x} y={s.y} width={s.w} height={s.h} rx="4"
                  fill={color[state]} fillOpacity={state === "ok" ? 0.08 : 0.25}
                  stroke={color[state]} strokeWidth={on ? 2.5 : 1} strokeDasharray={on ? undefined : "4 3"}
                >
                  {state !== "ok" && <animate attributeName="fill-opacity" values="0.15;0.4;0.15" dur="2s" repeatCount="indefinite" />}
                </rect>
                <text x={s.x + 6} y={s.y + 14} fontSize="10" fill="var(--foreground)" fontFamily="var(--font-mono, monospace)">{s.name}</text>
              </g>
            );
          })}
        </svg>
        <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
          {(["ok", "warn", "bad"] as const).map((k) => (
            <span key={k} className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm" style={{ background: color[k] }} />{label[k]}</span>
          ))}
          <span>· 부위를 눌러 상세 확인</span>
        </div>
      </div>

      <div className="space-y-3 text-sm">
        <div>
          <div className="font-mono text-xs text-muted-foreground">{v.vehicle_no} · DEMO</div>
          <div className="text-base font-semibold">{sys.name}</div>
          <div className="mt-1"><StatusTag status={st === "bad" ? "bad" : st === "warn" ? "warn" : "ok"} label={label[st]} /></div>
        </div>
        <dl className="grid grid-cols-2 gap-2 font-mono text-xs">
          <dt className="text-muted-foreground">위험 점수</dt><dd>{v.risk_score.toFixed(3)}</dd>
          <dt className="text-muted-foreground">등급</dt><dd>{v.grade}</dd>
          <dt className="text-muted-foreground">엔진시간</dt><dd>{v.engine_hours.toLocaleString("ko-KR")} h</dd>
          <dt className="text-muted-foreground">RUL</dt><dd>{v.rul_hours} h / {v.rul_days_est}일</dd>
        </dl>
        <div>
          <div className="mb-1 text-xs text-muted-foreground">RUL 잔여(30일 기준 표시)</div>
          <div className="h-2 rounded bg-muted"><div className="h-full rounded" style={{ width: `${Math.min(100, (v.rul_days_est / 30) * 100)}%`, background: color[st === "ok" ? "warn" : st] }} /></div>
        </div>
        <div className="text-xs">센서 플래그: {v.sensor_flags.join(" · ")}</div>
        <Note title="가정">플래그→계통 매핑과 부위 도식은 데모용입니다. RUL은 차량 단위 값이며 계통별 수명이 아닙니다.</Note>
      </div>
    </div>
  );
}
