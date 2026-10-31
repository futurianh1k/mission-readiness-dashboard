import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { StatusTag, type Status } from "@/components/kit";
import { data } from "@/lib/data";

const { scenario1: s1, scenario2: s2, scenario3: s3, scenario4: s4, scenario5: s5 } = data;

type NodeT = {
  id: string; label: string; kind: string; x: number; y: number; status: Status;
  to: "/water-demand" | "/maintenance" | "/supply-balance" | "/fuel-scenarios" | "/edge-sync" | "/anomalies";
  facts: [string, string][]; note: string;
};

const nodes: NodeT[] = [
  { id: "c2", label: "중앙 C2", kind: "지휘·데이터 허브", x: 120, y: 200, status: "warn", to: "/edge-sync",
    facts: [["동기화 대상", `${s5.n_items}건`], ["일치율", `${s5.sync_match_pct}%`], ["평균 편차", `${s5.mean_divergence_pct}%`]],
    note: "재연결 후 불일치 항목 수동 검토 우선." },
  { id: "rear", label: "후방 보급창", kind: "탄약·유류 비축", x: 300, y: 110, status: "warn", to: "/fuel-scenarios",
    facts: [["유류 저장용량", `${(s4.storage_cap_L / 1000).toLocaleString()}kL`], ["30일 누적", "전 시나리오 용량 초과"]],
    note: "후방 보충량은 JSON상 0 — 보고서와 불일치." },
  { id: "asp", label: "전방 ASP", kind: "탄약 보급소", x: 500, y: 200, status: "bad", to: "/supply-balance",
    facts: [["OTIF", `${s3.otif_pct}%`], ["지연 수송", `${s3.delayed_shipments}건`], ["리드타임 오차", `${s3.leadtime_err_pct}%`]],
    note: "배차 지연 2 · 통제 구간 1 (보고서 서술)." },
  { id: "water", label: "급수 지원소", kind: "급수", x: 300, y: 310, status: "warn", to: "/water-demand",
    facts: [["WAPE", `${s1.wape_pct}%`], ["P90 커버리지", `${s1.p90_coverage_pct}% / 목표 90%`]],
    note: "점예측은 양호, 불확실성 구간은 과소." },
  { id: "maint", label: "정비대", kind: "장갑차 정비", x: 500, y: 340, status: "info", to: "/maintenance",
    facts: [["B등급", `${s2.n_grade_B}대`], ["사전 탐지", `${s2.sim_detected}/${s2.sim_breakdowns}건`], ["일괄 정비 완료", `D+${s2.batch_completion_day}`]],
    note: "n=5 모의 표본 — 일반화 불가." },
  { id: "b1", label: "1여단", kind: "전방 부대", x: 700, y: 120, status: "warn", to: "/anomalies",
    facts: [["소모 이상", "검토 필요"], ["탄약 순값", "품목별 상이"]], note: "이상 탐지 화면에서 상세 검토." },
  { id: "b2", label: "2여단", kind: "전방 부대", x: 700, y: 290, status: "warn", to: "/anomalies",
    facts: [["재고 불일치", "검토 필요"], ["탄약 순값", "품목별 상이"]], note: "이상 탐지 화면에서 상세 검토." },
];

const links: [string, string, Status][] = [
  ["c2", "rear", "warn"], ["c2", "water", "ok"], ["rear", "asp", "bad"], ["asp", "b1", "bad"],
  ["asp", "b2", "warn"], ["water", "b2", "ok"], ["maint", "b2", "ok"], ["maint", "b1", "ok"], ["c2", "maint", "ok"],
];

const color: Record<Status, string> = {
  ok: "var(--ok)", warn: "var(--warning)", bad: "var(--destructive)", info: "var(--muted-foreground)",
};

export function TacticalMap() {
  const [sel, setSel] = useState<string | null>("asp");
  const node = nodes.find((n) => n.id === sel);
  const pos = (id: string) => nodes.find((n) => n.id === id)!;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="relative overflow-hidden rounded-md border bg-card">
        <svg viewBox="0 0 820 420" className="h-auto w-full" role="group" aria-label="2D 전술 개요도 (합성)">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="var(--border)" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="820" height="420" fill="url(#grid)" />
          <line x1="620" y1="20" x2="620" y2="400" stroke="var(--muted-foreground)" strokeDasharray="6 6" opacity="0.5" />
          <text x="628" y="36" fontSize="11" fill="var(--muted-foreground)" fontFamily="monospace">FEBA (가상)</text>
          <text x="16" y="24" fontSize="11" fill="var(--muted-foreground)" fontFamily="monospace">REAR</text>
          {links.map(([a, b, st]) => {
            const p = pos(a), q = pos(b);
            const active = sel === a || sel === b;
            return (
              <line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={color[st]}
                strokeWidth={active ? 3 : 1.5} opacity={active ? 1 : 0.5}
                strokeDasharray={st === "bad" ? "8 5" : st === "warn" ? "3 4" : undefined} />
            );
          })}
          {nodes.map((n) => {
            const on = sel === n.id;
            return (
              <g key={n.id} transform={`translate(${n.x},${n.y})`} className="cursor-pointer" tabIndex={0} role="button"
                aria-label={`${n.label} 상세 보기`} aria-pressed={on}
                onClick={() => setSel(n.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSel(n.id)}>
                {on && <circle r="30" fill="none" stroke="var(--primary)" strokeWidth="2" />}
                <rect x="-20" y="-20" width="40" height="40" rx="4" fill="var(--background)" stroke={color[n.status]} strokeWidth="2.5" />
                <circle r="6" fill={color[n.status]} />
                <text y="38" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">{n.label}</text>
              </g>
            );
          })}
        </svg>
        <div className="flex flex-wrap gap-3 border-t px-3 py-2 text-[11px] text-muted-foreground">
          <span>실선 정상 · 점선 주의 · 긴 점선 미달</span>
          <span>노드 위치는 가상 배치이며 실제 좌표가 아닙니다</span>
        </div>
      </div>
      <aside className="rounded-md border bg-card p-4" aria-live="polite">
        {node ? (
          <>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[11px] text-muted-foreground">{node.kind}</p>
                <h3 className="text-lg font-bold">{node.label}</h3>
              </div>
              <button onClick={() => setSel(null)} aria-label="닫기" className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-2"><StatusTag status={node.status} /></div>
            <dl className="mt-4 space-y-2 text-sm">
              {node.facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2 border-b pb-1">
                  <dt className="text-muted-foreground">{k}</dt><dd className="font-mono">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{node.note}</p>
            <Link to={node.to} className="mt-4 inline-block text-sm text-primary underline">상세 화면으로 →</Link>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">개요도의 노드를 클릭하면 상세 수치가 표시됩니다.</p>
        )}
      </aside>
    </div>
  );
}
