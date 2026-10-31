import { useState } from "react";
import { fmt } from "@/components/kit";
import { data } from "@/lib/data";

const s = data.scenario3;
type Id = "rear" | "asp" | "b1" | "b2";
type Sel = { kind: "node"; id: Id } | { kind: "link"; id: string };

// 가상 배치 — 원본 자료에 좌표 없음
const NODES: Record<Id, { label: string; gx: number; gy: number; h: number }> = {
  rear: { label: "후방 종합보급창", gx: 0, gy: 0, h: 34 },
  asp: { label: "전방 ASP", gx: 3, gy: 0, h: 24 },
  b1: { label: "1여단", gx: 5.5, gy: -1.6, h: 18 },
  b2: { label: "2여단", gx: 5.5, gy: 1.6, h: 18 },
};
const LINKS = [
  { id: "rear-asp", a: "rear" as Id, b: "asp" as Id, label: "후방→ASP 보충선", status: "warn", badge: "배차 지연 2" },
  { id: "asp-b1", a: "asp" as Id, b: "b1" as Id, label: "ASP→1여단", status: "ok" },
  { id: "asp-b2", a: "asp" as Id, b: "b2" as Id, label: "ASP→2여단", status: "bad", badge: "통제 구간 1" },
  { id: "b1-b2", a: "b1" as Id, b: "b2" as Id, label: "1·2여단 융통선", status: "ok" },
];
const color = { ok: "var(--success)", warn: "var(--warning)", bad: "var(--destructive)" } as Record<string, string>;

const U = 70;
const iso = (gx: number, gy: number) => ({ x: 120 + (gx + gy) * U, y: 190 + (gy - gx) * U * 0.5 });

function Block({ id, active, onClick }: { id: Id; active: boolean; onClick: () => void }) {
  const n = NODES[id];
  const c = iso(n.gx, n.gy);
  const w = 26, d = 13, h = n.h;
  const top = `${c.x},${c.y - h - d} ${c.x + w},${c.y - h} ${c.x},${c.y - h + d} ${c.x - w},${c.y - h}`;
  const left = `${c.x - w},${c.y - h} ${c.x},${c.y - h + d} ${c.x},${c.y + d} ${c.x - w},${c.y}`;
  const right = `${c.x + w},${c.y - h} ${c.x},${c.y - h + d} ${c.x},${c.y + d} ${c.x + w},${c.y}`;
  const stroke = active ? "var(--primary)" : "var(--border)";
  return (
    <g onClick={onClick} className="cursor-pointer" role="button" aria-label={n.label}>
      <polygon points={left} fill="var(--muted)" stroke={stroke} />
      <polygon points={right} fill="var(--secondary)" stroke={stroke} />
      <polygon points={top} fill={active ? "var(--primary)" : "var(--card)"} fillOpacity={active ? 0.5 : 1} stroke={stroke} />
      <text x={c.x} y={c.y + 32} textAnchor="middle" fontSize={12} fill="var(--foreground)">{n.label}</text>
    </g>
  );
}

export function SupplyTwin() {
  const [sel, setSel] = useState<Sel>({ kind: "node", id: "asp" });
  const items = Object.entries(s.balance).map(([name, b]) => ({ name, ...(b as any) }));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="relative overflow-hidden rounded border border-border bg-background">
        <svg viewBox="0 0 640 330" className="w-full">
          <defs>
            <pattern id="isogrid" width="70" height="35" patternUnits="userSpaceOnUse">
              <path d="M0 17.5 L35 0 L70 17.5 L35 35 Z" fill="none" stroke="var(--border)" strokeOpacity="0.4" />
            </pattern>
          </defs>
          <rect width="640" height="330" fill="url(#isogrid)" />
          {LINKS.map((l) => {
            const p = iso(NODES[l.a].gx, NODES[l.a].gy), q = iso(NODES[l.b].gx, NODES[l.b].gy);
            const active = sel.kind === "link" && sel.id === l.id;
            const path = `M${p.x},${p.y} L${q.x},${q.y}`;
            return (
              <g key={l.id} onClick={() => setSel({ kind: "link", id: l.id })} className="cursor-pointer" aria-label={l.label} role="button">
                <path d={path} stroke="transparent" strokeWidth={16} />
                <path d={path} stroke={color[l.status]} strokeWidth={active ? 5 : 3} strokeDasharray={l.status === "ok" ? undefined : "8 5"} fill="none" />
                <circle r={4} fill={color[l.status]}>
                  <animateMotion dur={l.status === "bad" ? "6s" : l.status === "warn" ? "4s" : "2.5s"} repeatCount="indefinite" path={path} />
                </circle>
                {l.badge && (
                  <g transform={`translate(${(p.x + q.x) / 2},${(p.y + q.y) / 2 - 14})`}>
                    <rect x={-38} y={-10} width={76} height={18} rx={3} fill={color[l.status]} />
                    <text textAnchor="middle" y={3} fontSize={10} fill="var(--background)" fontWeight={600}>⚠ {l.badge}</text>
                  </g>
                )}
              </g>
            );
          })}
          {(Object.keys(NODES) as Id[]).map((id) => (
            <Block key={id} id={id} active={sel.kind === "node" && sel.id === id} onClick={() => setSel({ kind: "node", id })} />
          ))}
        </svg>
        <span className="absolute bottom-2 left-2 text-[10px] text-muted-foreground">가상 배치 · 합성 데이터 · 실선 정상 / 점선 지연·통제</span>
      </div>
      <aside className="rounded border border-border bg-card p-4 text-sm">
        {sel.kind === "node" ? (
          <>
            <h3 className="font-semibold">{NODES[sel.id].label}</h3>
            <table className="mt-3 w-full text-xs">
              <thead className="text-muted-foreground"><tr><th className="text-left">품목</th><th className="text-right">순값/보충</th></tr></thead>
              <tbody>
                {items.map((i) => {
                  const v = sel.id === "b1" ? i["1여단_순"] : sel.id === "b2" ? i["2여단_순"] : sel.id === "asp" ? i["1여단_순"] + i["2여단_순"] : i.rear_replenish;
                  return (
                    <tr key={i.name} className="border-t border-border">
                      <td className="py-1">{i.name}</td>
                      <td className={`py-1 text-right font-mono ${v < 0 ? "text-destructive" : ""}`}>{fmt(v)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted-foreground">
              {sel.id === "asp" ? "ASP 값은 두 여단 순값의 합(참고용)입니다." : sel.id === "rear" ? "JSON 후방 보충량은 모두 0으로, 보고서 서술과 불일치합니다." : "+잉여 / −부족, 단위 발"}
            </p>
          </>
        ) : (
          (() => {
            const l = LINKS.find((x) => x.id === sel.id)!;
            return (
              <>
                <h3 className="font-semibold">{l.label}</h3>
                <dl className="mt-3 space-y-1 text-xs">
                  <div className="flex justify-between"><dt>상태</dt><dd style={{ color: color[l.status] }}>{l.badge ?? "정상"}</dd></div>
                  <div className="flex justify-between"><dt>전체 OTIF</dt><dd className="font-mono">{s.otif_pct}%</dd></div>
                  <div className="flex justify-between"><dt>리드타임 오차</dt><dd className="font-mono">{s.leadtime_err_pct}%</dd></div>
                  <div className="flex justify-between"><dt>지연 수송(전체)</dt><dd className="font-mono">{s.delayed_shipments}건</dd></div>
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">경로별 지표는 원본에 없어 전체 값을 표시합니다. 지연 배지 위치는 보고서 서술을 바탕으로 한 가정입니다.</p>
              </>
            );
          })()
        )}
      </aside>
    </div>
  );
}
