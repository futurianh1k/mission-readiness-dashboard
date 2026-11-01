import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Droplets, Fuel, Network, RotateCcw, Truck, Wrench } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, fmt, PageHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { cascadeBaseline, cascadeDefaults, cascadeLimits, cascadeSource, simulateCascade, type CascadeInputs } from "@/lib/cascade-simulation";
import { data } from "@/lib/data";

const fields: { key: keyof CascadeInputs; label: string; unit: string }[] = [
  { key: "initialStock", label: "가정 시작 재고", unit: "L" },
  { key: "fuelDemand", label: "가정 일 유류 소요", unit: "L/일" },
  { key: "receiptAmount", label: "가정 1회 입고량", unit: "L" },
  { key: "receiptDay", label: "가정 예정 입고일", unit: "D+" },
  { key: "receiptDelay", label: "추가 입고 지연", unit: "일" },
  { key: "unavailableVehicles", label: "가정 제외 차량", unit: "대" },
  { key: "informationWaitHours", label: "가정 정보 확인 대기", unit: "시간" },
  { key: "fuelDependencyPct", label: "유류→수송 영향 계수", unit: "%" },
];
const presets = [
  { name: "복합 충격", values: cascadeDefaults },
  { name: "입고 지연만", values: { ...cascadeBaseline(cascadeDefaults), receiptDelay: 3 } },
  { name: "차량 제약만", values: { ...cascadeBaseline(cascadeDefaults), unavailableVehicles: 40 } },
  { name: "충격 없음", values: cascadeBaseline(cascadeDefaults) },
];
const pct = (n: number) => `${n.toFixed(1)}%`;
const liter = (n: number) => fmt(Math.round(n));

function AssumptionField({ field, value, onChange }: { field: typeof fields[number]; value: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState(false);
  useEffect(() => { setDraft(String(value)); setError(false); }, [value]);
  const limit = cascadeLimits[field.key];
  function update(text: string) {
    setDraft(text);
    const n = Number(text);
    const valid = text.trim() !== "" && Number.isInteger(n) && n >= limit.min && n <= limit.max;
    setError(!valid);
    if (valid) onChange(n);
  }
  return <div className="min-w-0">
    <label htmlFor={`cascade-${field.key}`} className="mb-1.5 flex justify-between gap-2 text-[11px] text-muted-foreground"><span>{field.label}</span><span>{field.unit}</span></label>
    <Input id={`cascade-${field.key}`} type="number" min={limit.min} max={limit.max} step={limit.step} value={draft} aria-invalid={error} aria-describedby={error ? `error-${field.key}` : undefined} onChange={e => update(e.target.value)} className="h-9 font-mono text-xs" />
    {error && <p id={`error-${field.key}`} role="alert" className="mt-1 text-[10px] text-destructive">{fmt(limit.min)}–{fmt(limit.max)} 정수 · 마지막 유효값 유지</p>}
  </div>;
}

export function CascadeWorkbench() {
  const [input, setInput] = useState<CascadeInputs>({ ...cascadeDefaults });
  const [day, setDay] = useState(6);
  const [selected, setSelected] = useState("transport");
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const result = simulateCascade(input);
  const baseline = simulateCascade(cascadeBaseline(input));
  const row = result.rows.find(r => r.day === day);
  const baseRow = baseline.rows.find(r => r.day === day);
  if (!row || !baseRow) return null;
  const nodes = [
    { id: "information", label: "정보 확인", code: "S5 · 가정", Icon: Network, value: `${input.informationWaitHours}h`, detail: `입고 대기 +${result.informationWaitDays}일`, state: input.informationWaitHours > 0, formula: "정보 대기일 = ceil(가정 대기시간 / 24). 실제 통신 상태·동기화 일치율과 연결하지 않습니다.", to: "/edge-sync" as const },
    { id: "fuel", label: "유류 수급", code: "S4 · 모의", Icon: Fuel, value: pct(row.fuelRatio * 100), detail: `충족 ${liter(row.served)} / ${fmt(input.fuelDemand)} L`, state: row.unmet > 0, formula: "입고일 = 예정일 + 추가 지연 + 정보 대기일. 당일 입고 → 상한 적용 → 소요 충족. 유류 충족률 = 충족량 / 가정 소요량 (소요 0은 100%).", to: "/fuel-scenarios" as const },
    { id: "fleet", label: "차량 제약", code: "S2 · 가정", Icon: Wrench, value: `${result.availableVehicles} / ${cascadeSource.fleet}`, detail: `가정 제외 ${input.unavailableVehicles}대`, state: input.unavailableVehicles > 0, formula: "가정 차량 비율 = (106 − 가정 제외 차량) / 106. 원본 정비 전 가용 106대는 정규화용 대리값이며 실제 급수·수송 차량 수가 아닙니다. 센서 플래그·RUL에서 제외 차량을 추론하지 않습니다.", to: "/maintenance" as const },
    { id: "transport", label: "수송 용량", code: "S3 · 모의", Icon: Truck, value: pct(row.transportRatio * 100), detail: "가정 상대 용량 · OTIF 아님", state: row.transportRatio < 1, formula: "상대 수송 용량 = 차량 비율 × [1 − 영향 계수 × (1 − 유류 충족률)]. 인과 계수는 임의 선형 가정으로 검증된 예측 모델이 아닙니다. 탄약 배분·경로·OTIF를 재계산하지 않습니다.", to: "/supply-balance" as const },
    { id: "water", label: "급수 충족", code: "S1 · 모의", Icon: Droplets, value: pct(row.waterDelivered / row.waterDemand * 100), detail: `미충족 ${liter(row.waterUnmet)} L`, state: row.waterUnmet > 0, formula: "가정 급수 용량 = 108,267 L/일 × 상대 수송 용량. 원본 일 P90 피크를 예시 용량 대리값으로 차용하며 실제 배차 용량이 아닙니다. 충족량 = min(원본 7일 P50 소요, 가정 용량). 미충족은 이월하지 않습니다.", to: "/water-demand" as const },
  ];
  const detail = nodes.find(n => n.id === selected);
  const chart = result.rows.map((r, i) => ({ day: `D+${r.day}`, demand: r.waterDemand, baseline: baseline.rows[i]?.waterDelivered ?? 0, hypothesis: r.waterDelivered }));
  const reset = () => { setInput({ ...cascadeDefaults }); setDay(6); setSelected("transport"); };
  return <div className="space-y-5" data-cascade-ready={ready}>
    <PageHeader code="XS / CROSS-SCENARIO LAB" title="연쇄 파급효과 시뮬레이터" desc="7일 · 기준과 복합 충격 가정 비교 · 합성 데이터 데모" />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1" aria-label="충격 프리셋">{presets.map(p => <Button key={p.name} size="sm" variant={JSON.stringify(input) === JSON.stringify(p.values) ? "secondary" : "ghost"} aria-pressed={JSON.stringify(input) === JSON.stringify(p.values)} onClick={() => setInput({ ...p.values })}>{p.name}</Button>)}</div>
      <Button variant="outline" size="sm" onClick={reset}><RotateCcw />가정 초기화</Button>
    </div>
    <section aria-label="7일 영향 요약" className="grid grid-cols-2 border-y bg-card/50 lg:grid-cols-4">
      {[
        { label: "급수 누적 미충족", value: `${liter(result.totalWaterUnmet)} L`, note: `기준 ${liter(baseline.totalWaterUnmet)} L`, alert: result.totalWaterUnmet > 0 },
        { label: "첫 급수 미충족", value: result.firstWaterShortage ? `D+${result.firstWaterShortage}` : "없음", note: `유류 미충족 ${result.firstFuelShortage ? `D+${result.firstFuelShortage}` : "없음"}`, alert: result.firstWaterShortage !== null },
        { label: "평균 상대 수송 용량", value: pct(result.averageTransportPct), note: `기준 ${pct(baseline.averageTransportPct)} · 모의 지수`, alert: result.averageTransportPct < 100 },
        { label: "가정 실제 입고일", value: `D+${result.effectiveReceiptDay}`, note: result.effectiveReceiptDay > 7 ? "7일 분석 기간 밖 · 입고 미반영" : `예정 D+${input.receiptDay} · 1회 입고`, alert: result.effectiveReceiptDay > 7 },
      ].map(m => <div className="kpi-strip-cell min-w-0 p-4" key={m.label}><p className="text-[11px] text-muted-foreground">{m.label}</p><p className={`mt-2 break-words font-mono text-xl font-semibold ${m.alert ? "text-warning" : "text-chart-2"}`}>{m.value}</p><p className="mt-2 text-[10px] text-muted-foreground">{m.note}</p></div>)}
    </section>
    <div className="grid border lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="border-b bg-card/50 p-4 lg:border-b-0 lg:border-r" aria-label="모의 가정 입력">
        <h2 className="mb-4 text-sm font-semibold">가정 입력 <span className="ml-1 font-mono text-[10px] text-primary">SANDBOX</span></h2>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-1">{fields.map(field => <AssumptionField key={field.key} field={field} value={input[field.key]} onChange={n => setInput(prev => ({ ...prev, [field.key]: n }))} />)}</div>
        <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">기준은 동일한 재고·입고량·소요·계수를 사용하되 추가 지연·제외 차량·정보 대기는 0입니다. 저장 상한 320,000 L. 원본 값은 변경되지 않습니다.</p>
      </aside>
      <div className="min-w-0">
        <section className="investigation-graph border-b p-4" aria-label="모의 영향 연결도">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">모의 영향 연결도</h2><span className="font-mono text-xs text-primary">D+{day}</span></div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">{nodes.map(n => <Button key={n.id} variant="ghost" aria-pressed={selected === n.id} onClick={() => setSelected(n.id)} className={`h-auto min-w-0 justify-start whitespace-normal rounded-sm border p-3 text-left ${selected === n.id ? "border-primary bg-accent" : "bg-card"}`}><span className="block w-full"><span className="flex items-center justify-between"><n.Icon className={`h-5 w-5 ${n.state ? "text-warning" : "text-chart-2"}`} /><span className="font-mono text-[9px] text-muted-foreground">{n.code}</span></span><span className="mt-3 block text-xs">{n.label}</span><span className={`mt-2 block break-words font-mono text-lg ${n.state ? "text-warning" : "text-chart-2"}`}>{n.value}</span><span className="mt-2 block text-[10px] font-normal leading-relaxed text-muted-foreground">{n.detail}</span></span></Button>)}</div>
          <p className="mt-3 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground"><span>정보 확인 → 입고 시점</span><ArrowRight className="h-3 w-3" /><span>유류 충족률 × 차량 비율</span><ArrowRight className="h-3 w-3" /><span>수송 용량</span><ArrowRight className="h-3 w-3" /><span>급수 충족</span></p>
          {detail && <div className="mt-4 border-t pt-3" aria-live="polite" aria-label="선택 영향 계산 근거"><div className="flex items-center justify-between gap-3"><h3 className="text-xs font-semibold">{detail.label} · 계산 근거</h3><Button asChild size="sm" variant="link" className="h-auto px-0 text-[11px]"><Link to={detail.to}>원본 화면<ArrowRight /></Link></Button></div><p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{detail.formula}</p></div>}
        </section>
        <section className="p-4" aria-label="일별 급수 비교">
          <h2 className="text-sm font-semibold">일별 급수 · 기준 / 가정</h2>
          <div className="mt-4 h-[270px] min-w-0" role="img" aria-label="원본 7일 소요와 기준·가정 급수 충족량 비교 차트"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" /><XAxis dataKey="day" {...axis} /><YAxis {...axis} width={48} tickFormatter={n => `${n / 1000}k`} /><Tooltip {...chartTooltip} formatter={(v: number) => `${liter(v)} L`} /><Legend wrapperStyle={{ fontSize: 11 }} /><Line name="원본 P50 소요" dataKey="demand" stroke="var(--muted-foreground)" strokeDasharray="3 4" dot={false} isAnimationActive={false} /><Line name="기준 충족" dataKey="baseline" stroke="var(--chart-2)" strokeDasharray="7 3" dot={false} strokeWidth={2} isAnimationActive={false} /><Line name="가정 충족" dataKey="hypothesis" stroke="var(--warning)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
          <div className="mt-3 flex items-center gap-4"><span className="shrink-0 font-mono text-xs">D+{day}</span><Slider min={1} max={7} step={1} value={[day]} aria-label="연쇄 조회일" onValueChange={v => { const next = v[0]; if (next !== undefined) setDay(next); }} /></div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-xs sm:grid-cols-4">{[["가정 일말 유류", `${liter(row.closing)} L`], ["가정 수송 용량", pct(row.transportRatio * 100)], ["기준 급수 충족", `${liter(baseRow.waterDelivered)} L`], ["가정 급수 충족", `${liter(row.waterDelivered)} L`]].map(([k, v]) => <div key={k}><dt className="text-[10px] text-muted-foreground">{k}</dt><dd className="mt-1 font-mono">{v}</dd></div>)}</dl>
        </section>
      </div>
    </div>
    <section aria-label="일별 연쇄 계산표"><h2 className="mb-3 text-sm font-semibold">일별 연쇄 추적 <span className="ml-2 text-[10px] font-normal text-muted-foreground">L · 표시 반올림 / 내부 계산 소수 유지</span></h2><DataTable head={["조회일", "유류 입고", "유류 일말", "유류 미충족", "수송 용량", "급수 소요", "기준 충족", "가정 충족", "가정 미충족"]} rows={result.rows.map((r, i) => [<Button key={r.day} size="sm" variant={day === r.day ? "secondary" : "ghost"} aria-pressed={day === r.day} onClick={() => setDay(r.day)}>D+{r.day}</Button>, liter(r.acceptedReceipt), liter(r.closing), liter(r.unmet), pct(r.transportRatio * 100), fmt(r.waterDemand), liter(baseline.rows[i]?.waterDelivered ?? 0), liter(r.waterDelivered), <span key="unmet" className={r.waterUnmet > 0 ? "text-warning" : "text-muted-foreground"}>{liter(r.waterUnmet)}</span>])} /></section>
    <section className="border-t pt-4" aria-label="원본과 가정의 구분"><h2 className="text-sm font-semibold">원본 지표 · 계산하지 않는 값</h2><div className="mt-3 grid gap-2 text-[11px] text-muted-foreground sm:grid-cols-2 lg:grid-cols-4"><p>S1 WAPE {data.scenario1.wape_pct}% · P90 커버리지 {data.scenario1.p90_coverage_pct}%</p><p>S2 RUL·위험등급·탐지율 변경 없음</p><p>S3 OTIF {data.scenario3.otif_pct}% · 탄약 재분배 변경 없음</p><p>S5 일치율 {data.scenario5.sync_match_pct}% · 물리 용량과 무관</p></div><p className="mt-3 text-[11px] leading-relaxed text-warning">합성 데이터·임의 연쇄 가정입니다. 106대와 108,267 L/일은 예시 정규화 대리값이며 실제 수송 차량·급수 용량이 아닙니다. 시작 재고·입고량·정보 대기·차량 제외·영향 계수는 가정이며, 원본에서 인과관계가 입증되지 않았습니다. 예측·종합 가용도·실행 권고를 산출하지 않습니다.</p></section>
  </div>;
}