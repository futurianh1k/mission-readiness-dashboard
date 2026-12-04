import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, fmt, Note, StatusTag } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { data } from "@/lib/data";
import { fuelLimits, simulateFuel, type FuelInputs } from "@/lib/fuel-simulation";

const source = data.scenario4;
const presets = Object.keys(source.daily_by_scenario) as (keyof typeof source.daily_by_scenario)[];
const defaults: FuelInputs = {
  initialStock: source.storage_cap_L, capacity: source.storage_cap_L,
  dailyDemand: source.daily_by_scenario["중간(경계강화)"], days: 30,
  replenishmentEnabled: false, replenishmentEvery: 7, replenishmentAmount: 200000,
};
const fields = [
  { key: "initialStock", label: "시작 재고", unit: "L" },
  { key: "dailyDemand", label: "일 소요", unit: "L/일" },
  { key: "days", label: "비교 기간", unit: "일" },
  { key: "capacity", label: "저장 상한", unit: "L" },
  { key: "replenishmentEvery", label: "보충 주기", unit: "일" },
  { key: "replenishmentAmount", label: "회당 예정 입고", unit: "L" },
] as const;
const dayText = (day: number | null) => day === null ? "기간 내 없음" : `D+${day}`;

function Result({ title, result }: { title: string; result: ReturnType<typeof simulateFuel> }) {
  return <div className="border-t pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{title}</h3><StatusTag status={result.totalUnmet > 0 ? "bad" : "ok"} label={result.totalUnmet > 0 ? "미충족 발생" : "기간 내 소요 충족 (가정)"} /></div>
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
      {[["최초 일말 재고 0", dayText(result.firstDepletionDay)], ["최초 소요 미충족", dayText(result.firstShortageDay)], ["기말 재고", `${fmt(result.finalStock)} L`], ["누적 미충족", `${fmt(result.totalUnmet)} L`], ["누적 실제 입고", `${fmt(result.totalAccepted)} L`], ["용량 초과 미수용", `${fmt(result.totalRejected)} L`]].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 font-mono text-sm tabular-nums">{value}</dd></div>)}
    </dl>
  </div>;
}

export function FuelInventory() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [input, setInput] = useState<FuelInputs>(defaults);
  const [drafts, setDrafts] = useState<Partial<Record<keyof typeof fuelLimits, string | undefined>>>({});
  const [day, setDay] = useState(1);
  const [showTable, setShowTable] = useState(false);
  const selectedDay = Math.min(day, input.days);
  const baseline = simulateFuel({ ...defaults, days: input.days });
  const scenario = simulateFuel(input);
  const selected = scenario.rows.find(row => row.day === selectedDay);
  const errors = fields.filter(({ key }) => {
    const draft = drafts[key];
    if (draft === undefined) return false;
    const value = Number(draft);
    return draft.trim() === "" || !Number.isInteger(value) || value < fuelLimits[key].min || value > fuelLimits[key].max
      || (key === "initialStock" && value > input.capacity) || (key === "capacity" && value < input.initialStock);
  });
  function update(key: keyof typeof fuelLimits, value: number) {
    const { min, max } = fuelLimits[key];
    if (!Number.isInteger(value) || value < min || value > max
      || (key === "initialStock" && value > input.capacity) || (key === "capacity" && value < input.initialStock)) return;
    setInput(previous => ({ ...previous, [key]: value }));
  }
  const series = [{ day: 0, baseline: defaults.initialStock, scenario: input.initialStock }, ...scenario.rows.map((row, index) => ({ day: row.day, baseline: baseline.rows[index]?.closing ?? 0, scenario: row.closing }))];
  const waterfall = selected ? [
    { label: "시작 재고", offset: 0, amount: selected.opening, color: "var(--chart-2)" },
    { label: "실제 입고 (+)", offset: selected.opening, amount: selected.acceptedReceipt, color: "var(--ok)" },
    { label: "충족 소요 (−)", offset: selected.closing, amount: selected.served, color: "var(--warning)" },
    { label: "일말 재고", offset: 0, amount: selected.closing, color: "var(--primary)" },
  ] : [];

  return <section className="space-y-5" aria-label="유류 재고 비교" data-ready={ready}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <div><p className="font-mono text-xs text-primary">S4 / INVENTORY SANDBOX</p><h2 className="mt-1 text-lg font-semibold">일별 재고 · 기준 / 가정 비교</h2></div>
      <Button variant="outline" size="sm" onClick={() => { setInput(defaults); setDrafts({}); setDay(1); }}><RotateCcw />가정 초기화</Button>
    </div>
    <Note title="원본과 별도인 재고 가정" status="warn">원본의 320,000 L는 저장용량이며 시작 재고가 아닙니다. 기준은 시작 재고 320,000 L·중간 소요 60,800 L/일·보충 없음으로 가정합니다. 보충을 켜면 기본 예시는 7일마다 200,000 L입니다. 실제 보급 일정이나 운용 권고가 아닙니다.</Note>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span>기준: 중간 · 보충 없음</span><span>가정: 입력값 반영</span><span>공통 기간: {input.days}일</span></div>
        <div className="h-80 min-w-0" role="img" aria-label="기준과 가정의 일말 재고 비교 차트">
          <ResponsiveContainer><LineChart data={series} margin={{ top: 20, right: 12, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="day" type="number" domain={[0, input.days]} tickFormatter={value => `D+${value}`} {...axis} />
            <YAxis {...axis} width={55} tickFormatter={value => `${value / 1000}k`} />
            <Tooltip {...chartTooltip} labelFormatter={value => `D+${value} · 일말 재고`} formatter={(value: number) => `${fmt(value)} L`} />
            <Legend wrapperStyle={{ fontSize: 13 }} />
            <ReferenceLine y={input.capacity} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "가정 저장 상한", fill: "var(--muted-foreground)", fontSize: 12, position: "insideTopRight" }} />
            <ReferenceLine x={selectedDay} stroke="var(--primary)" strokeDasharray="2 4" />
            <Line name="기준 (가정)" type="linear" dataKey="baseline" stroke="var(--chart-2)" strokeDasharray="5 4" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line name="변경 가정" type="linear" dataKey="scenario" stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart></ResponsiveContainer>
        </div>
        <div className="border-y py-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold">D+{selectedDay} · 가정 수불 워터폴</h3><span className="text-xs text-muted-foreground">단위 L · 입고 후 소요 차감</span></div>
          <Slider aria-label="수불 조회일" value={[selectedDay]} min={1} max={Math.max(2, input.days)} step={1} disabled={input.days === 1} onValueChange={([value]) => setDay(Math.min(value ?? 1, input.days))} />
          <div className="mt-4 h-60" role="img" aria-label={`D+${selectedDay} 가정 재고 수불 차트`}>
            <ResponsiveContainer><BarChart data={waterfall} margin={{ top: 10, right: 10, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" {...axis} interval={0} fontSize={12} />
              <YAxis {...axis} width={55} tickFormatter={value => `${value / 1000}k`} />
              <Tooltip {...chartTooltip} cursor={false} filterNull formatter={(value: number, name: string) => name === "offset" ? null : [`${fmt(value)} L`, "수불량 (절댓값)"]} />
              <Bar dataKey="offset" stackId="stock" fill="none" tooltipType="none" isAnimationActive={false} />
              <Bar dataKey="amount" stackId="stock" isAnimationActive={false}>{waterfall.map(row => <Cell key={row.label} fill={row.color} />)}</Bar>
            </BarChart></ResponsiveContainer>
          </div>
          {selected && <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">{[["시작 재고", selected.opening], ["실제 입고 (+)", selected.acceptedReceipt], ["충족 소요 (−)", selected.served], ["일말 재고", selected.closing]].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 font-mono">{fmt(Number(value))} L</dd></div>)}</dl>}
          {selected && <p className="mt-3 text-xs text-muted-foreground">예정 입고 {fmt(selected.plannedReceipt)} L · 미수용 {fmt(selected.rejectedReceipt)} L · 소요 {fmt(selected.demand)} L · 미충족 {fmt(selected.unmet)} L</p>}
        </div>
      </div>
      <aside className="min-w-0 space-y-4 border-t pt-4 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0" aria-label="변경 가정 입력">
        <h3 className="text-sm font-semibold">변경 가정</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="일 소요 시나리오">{presets.map(name => <Button key={name} variant={input.dailyDemand === source.daily_by_scenario[name] ? "default" : "outline"} size="sm" aria-pressed={input.dailyDemand === source.daily_by_scenario[name]} onClick={() => { update("dailyDemand", source.daily_by_scenario[name]); setDrafts(previous => ({ ...previous, dailyDemand: undefined })); }}>{name.split("(")[0]}</Button>)}</div>
        <label className="flex items-center justify-between gap-3 border-y py-3 text-sm" htmlFor="fuel-replenishment">가상 정기 보충<input id="fuel-replenishment" type="checkbox" checked={input.replenishmentEnabled} onChange={event => setInput(previous => ({ ...previous, replenishmentEnabled: event.target.checked }))} className="h-4 w-4 accent-primary" /></label>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-1">
          {fields.map(({ key, label, unit }) => {
            const disabled = key.startsWith("replenishment") && !input.replenishmentEnabled;
            const invalid = errors.some(field => field.key === key);
            return <div key={key}><label htmlFor={`fuel-${key}`} className="mb-1.5 flex flex-wrap justify-between gap-1 text-xs"><span>{label}</span><span className="text-muted-foreground">{unit}</span></label>
              <Input id={`fuel-${key}`} type="number" inputMode="numeric" min={fuelLimits[key].min} max={key === "initialStock" ? input.capacity : fuelLimits[key].max} step={1} disabled={disabled} value={drafts[key] ?? input[key]} aria-invalid={invalid} aria-describedby={invalid ? `fuel-${key}-error` : undefined} onChange={event => { const text = event.target.value; setDrafts(previous => ({ ...previous, [key]: text })); if (text.trim() !== "") update(key, Number(text)); }} className="font-mono" />
              {invalid && <p id={`fuel-${key}-error`} className="mt-1 text-xs text-destructive">{key === "initialStock" || key === "capacity" ? "시작 재고 ≤ 저장 상한이어야 합니다. " : ""}{fmt(fuelLimits[key].min)}–{fmt(fuelLimits[key].max)} 사이 정수를 입력하세요.</p>}
            </div>;
          })}
        </div>
        {errors.length > 0 && <p role="alert" className="text-xs text-warning">유효하지 않은 입력은 계산에 반영되지 않습니다. 마지막 유효값을 표시합니다.</p>}
        <Result title="기준 결과 (가정)" result={baseline} />
        <Result title="변경 가정 결과" result={scenario} />
        <p className="border-t pt-3 text-xs text-muted-foreground">기준 대비 누적 미충족 차이 <span className="font-mono text-foreground">{scenario.totalUnmet - baseline.totalUnmet > 0 ? "+" : ""}{fmt(scenario.totalUnmet - baseline.totalUnmet)} L</span></p>
      </aside>
    </div>
    <div className="border-t pt-3">
      <Button variant="outline" size="sm" aria-expanded={showTable} aria-controls="fuel-daily-table" onClick={() => setShowTable(previous => !previous)}>{showTable ? "일별 수불표 접기" : "일별 수불표 보기"}</Button>
      {showTable && <div id="fuel-daily-table" className="mt-3"><DataTable head={["일", "기준 일말", "가정 시작", "예정 입고", "실제 입고", "미수용", "충족 소요", "미충족", "가정 일말"]} rows={scenario.rows.map((row, index) => [`D+${row.day}`, fmt(baseline.rows[index]?.closing ?? 0), fmt(row.opening), fmt(row.plannedReceipt), fmt(row.acceptedReceipt), fmt(row.rejectedReceipt), fmt(row.served), fmt(row.unmet), fmt(row.closing)])} /></div>}
    </div>
    <Note title="계산 한계">D+0은 시작 재고입니다. 보충은 D+주기부터 당일 소요 전에 입고되며 저장 상한 초과분은 미수용으로 분리합니다. 재고는 음수가 되지 않고 미충족 소요는 다음 날로 이월하지 않습니다. 유종·손실·수송 지연·안전재고·다중 저장소는 모델링하지 않습니다. 최초 일말 재고 0과 최초 미충족일은 다를 수 있으며 보충 후 재고가 회복될 수 있습니다.</Note>
  </section>;
}