import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, fmt, Grid, Kpi, Note, PageHeader, Panel } from "@/components/kit";
import { data } from "@/lib/data";

export const Route = createFileRoute("/water-demand")({
  head: () => ({
    meta: [
      { title: "S1 급수 수요 예측 | MIL-LOGIX AI 데모" },
      { name: "description", content: "P50/P90 급수 소요, WAPE·Bias·P90 커버리지 한계 지표 (합성 데이터)" },
      { property: "og:title", content: "S1 급수 수요 예측 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "합성 데이터 기반 급수 수요 예측 결과" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const s = data.scenario1;

function Page() {
  const week = s.daily_p50_first_week.map((v, i) => ({ day: `D+${i + 1}`, p50: v }));
  const totals = [
    { name: "P50 예측", v: s.P50_total_L },
    { name: "모의 실적", v: s.actual_total_L },
    { name: "P90 예측", v: s.P90_total_L },
  ];
  return (
    <div className="space-y-6">
      <PageHeader code="S1 / WATER DEMAND" title="급수 수요 예측" desc="21일 평가 기간의 분위수 예측 결과입니다. 정확도(WAPE)와 불확실성 포착(P90 커버리지)을 함께 확인하세요." />
      <Grid>
        <Kpi label="P50 총 소요" value={fmt(s.P50_total_L)} unit="L" />
        <Kpi label="P90 총 소요" value={fmt(s.P90_total_L)} unit="L" />
        <Kpi label="모의 실적" value={fmt(s.actual_total_L)} unit="L" sub={`P50 대비 ${fmt(s.actual_total_L - s.P50_total_L)}L`} />
        <Kpi label="급수차 (P90 기준)" value={`${s.water_trucks_p90}`} unit="대" sub="첨부 결과값, 산정식 미제공" />
      </Grid>
      <Grid cols={3}>
        <Kpi label="WAPE" value={`${s.wape_pct}`} unit="%" status="ok" sub="낮을수록 좋음" />
        <Kpi label="Bias" value={`${s.bias_pct}`} unit="%" status="ok" sub="음수 = 과소 예측 경향" />
        <Kpi label="P90 커버리지" value={`${s.p90_coverage_pct}`} unit="%" status="bad" sub="목표 90% · 평가 21일 (날짜별 분위수 표본 3개)" />
      </Grid>
      <Note status="bad" title="정확도는 목표 이내, 불확실성 구간은 과소">
        실적이 P90 이하인 날이 57.1%에 불과합니다. P90을 안전재고 기준으로 쓰면 약 10일 중 4일은 부족할 수 있습니다(모의 결과).
      </Note>
      <Grid cols={2}>
        <Panel title="첫 주 일별 P50 소요" meta="단위 L · 7일만 제공">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={week}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" {...axis} />
                <YAxis {...axis} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip {...chartTooltip} formatter={(v: number) => `${fmt(v)} L`} />
                <ReferenceLine y={s.daily_p90_peak} stroke="var(--chart-4)" strokeDasharray="4 4" label={{ value: `P90 최고 ${fmt(s.daily_p90_peak)}`, fill: "var(--chart-4)", fontSize: 12, position: "insideTopRight" }} />
                <Bar dataKey="p50" fill="var(--chart-1)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">나머지 14일 시계열은 원본에 없어 임의로 채우지 않았습니다.</p>
        </Panel>
        <Panel title="21일 총량 비교" meta="단위 L">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={totals} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid stroke="var(--border)" horizontal={false} />
                <XAxis type="number" {...axis} domain={[1700000, 1900000]} tickFormatter={(v) => `${(v / 1e6).toFixed(2)}M`} />
                <YAxis type="category" dataKey="name" {...axis} width={70} />
                <Tooltip {...chartTooltip} formatter={(v: number) => `${fmt(v)} L`} />
                <Bar dataKey="v" fill="var(--chart-2)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">축은 1.7M부터 시작합니다(차이 확대 표시).</p>
        </Panel>
      </Grid>
      <Panel title="데이터 표 보기">
        <DataTable head={["일자", "P50 (L)"]} rows={week.map((w) => [w.day, fmt(w.p50)])} />
      </Panel>
    </div>
  );
}
