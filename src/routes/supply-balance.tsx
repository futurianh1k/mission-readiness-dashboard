import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, fmt, Grid, Kpi, Note, PageHeader, Panel } from "@/components/kit";
import { data } from "@/lib/data";
import { SupplyTwin } from "@/components/supply-twin";

export const Route = createFileRoute("/supply-balance")({
  head: () => ({
    meta: [
      { title: "S3 탄약 재분배·수송 | MIL-LOGIX AI 데모" },
      { name: "description", content: "여단별 탄약 순잉여/부족과 OTIF·리드타임 오차 (합성 데이터)" },
      { property: "og:title", content: "S3 탄약 재분배·수송 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "합성 데이터 기반 재고 균형·수송 성과" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const s = data.scenario3;

function Page() {
  const items = Object.entries(s.balance).map(([name, b]) => ({ name, ...b }));
  const chart = items.map((i) => ({ name: i.name.replace(/\(.*\)/, ""), "1여단": i["1여단_순"], "2여단": i["2여단_순"] }));
  return (
    <div className="space-y-6">
      <PageHeader code="S3 / FORWARD REDISTRIBUTION" title="탄약 전방 재분배 및 수송" desc="여단 간 순잉여(+)/부족(−)과 수송 성과입니다. 경로·최적 재분배량은 자동 산출하지 않습니다." />
      <Note status="bad" title="자료 불일치: 후방 보충량">
        보고서는 4개 품목 모두 후방 보충이 필요하다고 서술하나, JSON의 <code>rear_replenish</code>는 모두 0입니다. 순값만으로 보충량을 확정할 수 없습니다.
      </Note>
      <Grid cols={3}>
        <Kpi label="OTIF" value={`${s.otif_pct}`} unit="%" status="bad" sub="정시·완전 납품 비율" />
        <Kpi label="지연 수송" value={`${s.delayed_shipments}`} unit="건" status="warn" sub="보고서 서술: 배차 지연 2 · 통제 구간 1" />
        <Kpi label="리드타임 예측 오차" value={`${s.leadtime_err_pct}`} unit="%" status="warn" />
      </Grid>
      <Panel title="보급망 디지털 트윈 (2.5D)" meta="거점·보급선을 눌러 상세 확인">
        <SupplyTwin />
      </Panel>
      <Panel title="품목별 여단 순값" meta="단위 발 · +잉여 / −부족">
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={chart}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" {...axis} />
              <YAxis {...axis} tickFormatter={(v) => fmt(v)} />
              <Tooltip {...chartTooltip} formatter={(v: number) => `${fmt(v)}발`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={0} stroke="var(--muted-foreground)" />
              <Bar dataKey="1여단" fill="var(--chart-1)" />
              <Bar dataKey="2여단" fill="var(--chart-2)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">5.56mm는 값 차이가 커서 박격탄 막대가 작게 보일 수 있습니다. 아래 표를 함께 확인하세요.</p>
      </Panel>
      <Panel title="재분배 방향 (원본 그대로)">
        <DataTable
          head={["품목", "1여단 순", "2여단 순", "제안 방향", "후방 보충(JSON)"]}
          rows={items.map((i) => [
            <span className="font-sans">{i.name}</span>,
            fmt(i["1여단_순"]),
            fmt(i["2여단_순"]),
            <span className="font-sans">{i.direction}</span>,
            <span className="text-warning">{i.rear_replenish} ⚠</span>,
          ])}
        />
      </Panel>
      <Note title="참고 정보">재분배 방향은 참고용이며 실행 명령이 아닙니다. 수송 경로·시간 추천은 MVP 범위 밖입니다.</Note>
    </div>
  );
}
