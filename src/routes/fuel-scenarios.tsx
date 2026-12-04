import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, fmt, Grid, Kpi, Note, PageHeader, Panel } from "@/components/kit";
import { Slider } from "@/components/ui/slider";
import { data, fuelOverflow } from "@/lib/data";
import { FuelInventory } from "@/components/fuel-inventory";

export const Route = createFileRoute("/fuel-scenarios")({
  head: () => ({
    meta: [
      { title: "S4 유류 수급 What-if | MIL-LOGIX AI 데모" },
      { name: "description", content: "합성 데이터 기반 유류 기준·가정 일별 재고 비교, 고갈·미충족 시점과 수불 워터폴 및 원본 누적 소요 탐색" },
      { property: "og:title", content: "S4 유류 수급 What-if | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "유류 일별 재고와 가상 보충 일정을 비교하는 What-if 데모. 고갈·미충족 시점, 수불 차트와 원본 한계를 확인합니다." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const s = data.scenario4;
const names = Object.keys(s.daily_by_scenario) as (keyof typeof s.daily_by_scenario)[];
const colors = ["var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

function Page() {
  const [daily, setDaily] = useState(60800);
  const [days, setDays] = useState(30);
  const [cap, setCap] = useState(s.storage_cap_L);
  const sim = fuelOverflow(daily, days, cap);

  const series = [0, 7, 14, 30].map((d) => {
    const row: Record<string, number | string> = { day: `D+${d}` };
    names.forEach((n) => { row[n] = d === 0 ? 0 : s.cumulative[n][`D+${d}일` as "D+7일"]; });
    return row;
  });

  return (
    <div className="space-y-6">
      <PageHeader code="S4 / FUEL WHAT-IF" title="태세전환기 유류 수급 What-if" desc="합성 데이터의 소요를 바탕으로 기준·가정 일별 재고를 비교합니다. 재고·보충 일정은 가상 입력이며 원본 누적값과 별도로 표시합니다." />
      <FuelInventory />
      <h2 className="border-t pt-5 text-lg font-semibold">원본 분석 · 누적 소요와 저장용량</h2>
      <Grid cols={3}>
        {names.map((n, i) => (
          <Kpi key={n} label={n} value={fmt(s.daily_by_scenario[n])} unit="L/일" sub={`30일 초과분 ${fmt(s["30d_overflow_L"][n])}L`} status={i === 0 ? "warn" : "bad"} />
        ))}
      </Grid>
      <Panel title="누적 소요 vs 저장용량" meta={`저장용량 ${fmt(s.storage_cap_L)}L`}>
        <div className="h-72">
          <ResponsiveContainer>
            <LineChart data={series}>
              <CartesianGrid stroke="var(--border)" />
              <XAxis dataKey="day" {...axis} />
              <YAxis {...axis} tickFormatter={(v) => `${v / 1e6}M`} />
              <Tooltip {...chartTooltip} formatter={(v: number) => `${fmt(v)} L`} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <ReferenceLine y={s.storage_cap_L} stroke="var(--primary)" strokeDasharray="5 5" label={{ value: "저장용량", fill: "var(--primary)", fontSize: 12, position: "insideTopLeft" }} />
              {names.map((n, i) => <Line key={n} dataKey={n} stroke={colors[i]} strokeWidth={2} dot />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      <Panel title="원본 누적값">
        <DataTable
          head={["시나리오", "D+7일", "D+14일", "D+30일", "30일 초과분"]}
          rows={names.map((n) => [<span className="font-sans">{n}</span>, fmt(s.cumulative[n]["D+7일"]), fmt(s.cumulative[n]["D+14일"]), fmt(s.cumulative[n]["D+30일"]), fmt(s["30d_overflow_L"][n])])}
        />
      </Panel>
      <Panel title="가정 시뮬레이션 (원본과 별도)" meta="누적 = 일 소요 × 일수 · 초과 = max(0, 누적 − 용량)">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-5">
            {[
              { l: "일 소요 (L)", v: daily, set: setDaily, min: 20000, max: 120000, step: 100 },
              { l: "기간 (일)", v: days, set: setDays, min: 1, max: 60, step: 1 },
              { l: "저장용량 (L)", v: cap, set: setCap, min: 100000, max: 3000000, step: 10000 },
            ].map((f) => (
              <div key={f.l}>
                <div className="mb-2 flex justify-between text-sm"><span>{f.l}</span><span className="font-mono">{fmt(f.v)}</span></div>
                <Slider value={[f.v]} min={f.min} max={f.max} step={f.step} onValueChange={([x]) => f.set(x ?? f.v)} aria-label={f.l} />
              </div>
            ))}
          </div>
          <div className="grid gap-3">
            <Kpi label="누적 소요 (가정)" value={fmt(sim.cumulative)} unit="L" />
            <Kpi label="용량 초과분 (가정)" value={fmt(sim.overflow)} unit="L" status={sim.overflow > 0 ? "bad" : "ok"} />
          </div>
        </div>
      </Panel>
      <Note status="warn" title="가정 기반 결과">시뮬레이션 값은 프런트엔드 계산이며 실제 모델 출력이나 운영 권고가 아닙니다.</Note>
    </div>
  );
}
