import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowRight, Boxes, Droplets, Fuel, RefreshCw, ScanSearch, Shield, TriangleAlert, Wrench, Crosshair } from "lucide-react";
import { StatusTag } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { data, anomalyCount, AS_OF } from "@/lib/data";
import { nodes } from "@/lib/overview";
import { TacticalMap } from "@/components/tactical-map";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "종합 상황판 | MIL-LOGIX AI 군수 관제" },
    { name: "description", content: "합성 군수 보급망과 급수·정비·수송 지표, 검토 경보를 통합 탐색하는 전술 관제 상황판입니다." },
    { property: "og:title", content: "종합 상황판 | MIL-LOGIX AI 군수 관제" },
    { property: "og:description", content: "지도 중심의 합성 군수 보급망·주요 지표·검토 경보 상황판" },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: Index,
});
const { scenario1: s1, scenario2: s2, scenario3: s3, scenario4: s4, scenario5: s5 } = data;
const alerts = [
  { id: "transport", node: "asp", title: "탄약 수송 지연", detail: "배차 지연 2건 · 통제 구간 1건", value: "3건", status: "bad" as const },
  { id: "coverage", node: "water", title: "급수 P90 커버리지 미달", detail: "57.1% / 목표 90% · 21일 평가", value: "57.1%", status: "bad" as const },
  { id: "fuel", node: "rear", title: "유류 누적 소요 > 저장용량", detail: "30일 · 전 시나리오 / 용량 320kL", value: "3개 시나리오", status: "warn" as const },
  { id: "consumption", node: "b1", title: "소모 이상 검토", detail: "구급약품 · 세탁비누 · 엔진오일", value: "3건", status: "warn" as const },
  { id: "inventory", node: "b2", title: "재고 불일치 검토", detail: "탄약 · 패드류 · 건전지 D", value: "3건", status: "warn" as const },
];
const metrics = [
  { label: "급수 WAPE", value: `${s1.wape_pct}`, unit: "%", note: `Bias ${s1.bias_pct}%`, color: "text-ok", state: "점예측 양호" },
  { label: "P90 커버리지", value: `${s1.p90_coverage_pct}`, unit: "%", note: "목표 90%", color: "text-destructive", state: "구간 미달" },
  { label: "수송 OTIF", value: `${s3.otif_pct}`, unit: "%", note: `지연 ${s3.delayed_shipments}건`, color: "text-destructive", state: "수송 미달" },
  { label: "정비 사전 탐지", value: `${s2.sim_detected}/${s2.sim_breakdowns}`, unit: "건", note: "n=5 · 일반화 불가", color: "text-chart-2", state: "모의 표본" },
  { label: "동기화 일치율", value: `${s5.sync_match_pct}`, unit: "%", note: `n=${s5.n_items} · 편차 ${s5.mean_divergence_pct}%`, color: "text-warning", state: "검토 필요" },
  { label: "이상 징후", value: `${anomalyCount}`, unit: "건", note: "소모 3 · 재고 차이 3", color: "text-warning", state: "미검토" },
];
const domains = [
  { to: "/water-demand" as const, code: "S1", name: "급수 수요 예측", Icon: Droplets, status: "warn" as const, value: "57.1%", metric: "P90 커버리지", note: "목표 90% 대비 미달" },
  { to: "/maintenance" as const, code: "S2", name: "장갑차 예측 정비", Icon: Wrench, status: "info" as const, value: "14대", metric: "B등급 정비 대상", note: "정비 완료 D+10 (모의)" },
  { to: "/supply-balance" as const, code: "S3", name: "탄약 재분배·수송", Icon: Boxes, status: "bad" as const, value: "75%", metric: "수송 OTIF", note: "리드타임 오차 21.8%" },
  { to: "/fuel-scenarios" as const, code: "S4", name: "유류 수급 What-if", Icon: Fuel, status: "warn" as const, value: "320kL", metric: "저장용량", note: "30일 누적 전 시나리오 초과" },
  { to: "/edge-sync" as const, code: "S5", name: "에지 단절·동기화", Icon: RefreshCw, status: "warn" as const, value: "80%", metric: "동기화 일치율", note: "10개 품목 · 평균 편차 8.15%" },
];
function Index() {
  const [selected, setSelected] = useState("asp");
  const [selectedAlert, setSelectedAlert] = useState<string | null>("transport");
  const [filter, setFilter] = useState<"all" | "bad" | "warn">("all");
  const node = nodes.find(n => n.id === selected);
  const visibleAlerts = alerts.filter(a => filter === "all" || a.status === filter);
  const chooseNode = (id: string) => { setSelected(id); setSelectedAlert(null); };
  return (
    <div className="overview space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="mb-1 font-mono text-[10px] text-primary">00 / COMMAND OVERVIEW</p><h1 className="text-2xl font-bold">종합 상황판</h1><p className="mt-1 text-xs text-muted-foreground">군수 지원 현황 · 모의 결과 및 검토 우선순위</p></div>
        <div className="flex items-center gap-3 text-[11px]"><span className="flex items-center gap-1.5 text-warning"><Shield className="h-3.5 w-3.5" />합성 데이터</span><span className="border-l pl-3 font-mono text-muted-foreground">{AS_OF}</span></div>
      </header>
      <section className="grid grid-cols-2 border-y bg-card/50 sm:grid-cols-3 lg:grid-cols-6" aria-label="주요 군수 지표">
        {metrics.map(m => <div key={m.label} className="kpi-strip-cell min-w-0 px-4 py-3"><p className="text-[11px] text-muted-foreground">{m.label}</p><p className={`mt-1 font-mono text-[26px] font-semibold leading-tight tabular-nums ${m.color}`}>{m.value}<span className="ml-1 text-xs font-normal text-muted-foreground">{m.unit}</span></p><div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px]"><span className={m.color}>{m.state}</span><span className="text-muted-foreground">{m.note}</span></div></div>)}
      </section>
      <div className="grid min-w-0 gap-0 border lg:grid-cols-[minmax(0,1fr)_250px] xl:grid-cols-[minmax(0,1fr)_300px]">
        <TacticalMap selected={selected} onSelect={chooseNode} />
        <aside className="flex min-w-0 flex-col border-t bg-card/70 lg:border-l lg:border-t-0" aria-label="거점 상세 및 검토 경보">
          {node && <section className="border-b p-4" aria-live="polite" aria-label="선택한 거점 상세">
            <div className="mb-3 flex items-center justify-between"><span className="flex items-center gap-1.5 font-mono text-[10px] text-primary"><Crosshair className="h-3.5 w-3.5" />SELECTED ASSET</span><span className="font-mono text-[10px] text-muted-foreground">{node.id.toUpperCase()}</span></div>
            <div className="flex items-center justify-between gap-2"><h3 className="text-lg font-semibold">{node.label}</h3><StatusTag status={node.status} /></div><p className="mt-0.5 text-[11px] text-muted-foreground">{node.kind}</p>
            <dl className="my-3 space-y-2">{node.facts.map(([k,v]) => <div key={k} className="flex flex-wrap justify-between gap-x-3 text-xs"><dt className="text-muted-foreground">{k}</dt><dd className="font-mono text-right">{v}</dd></div>)}</dl>
            <p className="text-[10px] leading-relaxed text-muted-foreground">{node.note}</p>
            <Button asChild variant="link" size="sm" className="mt-2 h-auto px-0"><Link to={node.to}>상세 분석<ArrowRight /></Link></Button>
          </section>}
          <section className="flex-1" aria-label="검토 경보">
            <div className="flex items-center justify-between px-4 pb-2 pt-3"><h2 className="flex items-center gap-2 text-sm font-semibold"><TriangleAlert className="h-3.5 w-3.5 text-warning" />검토 경보<span className="font-mono text-xs text-muted-foreground">{alerts.length}</span></h2><span className="text-[10px] text-muted-foreground">모의 · 우선순위순</span></div>
            <div className="flex gap-1 px-4 pb-2" aria-label="경보 필터">{([{ id: "all", name: "전체" }, { id: "bad", name: "미달" }, { id: "warn", name: "주의" }] as const).map(f => <Button key={f.id} variant={filter === f.id ? "secondary" : "ghost"} size="sm" className="h-6 px-2 text-[10px]" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.name}</Button>)}</div>
            <ul>{visibleAlerts.map(a => <li key={a.id}><Button variant="ghost" onClick={() => { setSelected(a.node); setSelectedAlert(a.id); }} aria-pressed={selectedAlert === a.id} className={`h-auto w-full justify-start whitespace-normal rounded-none border-l-2 px-4 py-2.5 text-left ${selectedAlert === a.id ? "border-primary bg-accent/60" : "border-transparent"}`}><span className={`mt-1 h-1.5 w-1.5 shrink-0 self-start ${a.status === "bad" ? "bg-destructive" : "bg-warning"}`} /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center justify-between gap-1 text-xs"><span>{a.title}</span><span className={`font-mono text-[10px] ${a.status === "bad" ? "text-destructive" : "text-warning"}`}>{a.value}</span></span><span className="mt-1 block text-[10px] font-normal leading-relaxed text-muted-foreground">{a.detail}</span></span></Button></li>)}</ul>
          </section>
        </aside>
      </div>
      <section aria-label="시나리오 작전 매트릭스">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">시나리오 작전 매트릭스<span className="ml-2 font-mono text-[10px] font-normal text-muted-foreground">5 DOMAINS</span></h2><div className="flex flex-wrap gap-4"><Button asChild variant="link" size="sm" className="h-auto px-0"><Link to="/cross-scenario">연쇄 파급효과<ArrowRight /></Link></Button><Button asChild variant="link" size="sm" className="h-auto px-0"><Link to="/anomalies"><ScanSearch />이상 탐지 검토<ArrowRight /></Link></Button></div></div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">{domains.map(d => <Button asChild key={d.to} variant="ghost" className="group h-auto min-w-0 justify-start whitespace-normal rounded-sm border bg-card/50 p-3 text-left"><Link to={d.to}><div className="w-full"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 font-mono text-[10px] text-primary"><d.Icon className="h-3.5 w-3.5" />{d.code}</span><ArrowDownRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary" /></div><h3 className="mt-2 text-xs font-semibold">{d.name}</h3><p className="mt-3 font-mono text-xl tabular-nums">{d.value}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{d.metric}</p><div className="mt-3"><StatusTag status={d.status} /></div><p className="mt-2 text-[10px] font-normal leading-relaxed text-muted-foreground">{d.note}</p></div></Link></Button>)}</div>
      </section>
      <div className="grid gap-3 border-t pt-3 text-[11px] text-muted-foreground sm:grid-cols-2"><p><TriangleAlert className="mr-1 inline h-3 w-3 text-warning" /><Link to="/data-quality" className="text-warning underline underline-offset-2">원본 불일치 1건</Link> · 후방 보충 필요 서술 / JSON 보충량 0</p><p className="sm:text-right">종합 가용도(Ao) 미산출 · MTBF·MTTR·MLDT 원자료 없음</p></div>
      <p className="text-[10px] text-muted-foreground">지도 경보 위치·거점 연결은 가상 예시입니다. 개별 KPI를 종합점수로 합산하지 않습니다.</p>
    </div>
  );
}
