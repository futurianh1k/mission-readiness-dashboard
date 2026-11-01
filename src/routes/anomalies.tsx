import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, fmt, Grid, Kpi, Note, PageHeader, Panel, StatusTag } from "@/components/kit";
import { data } from "@/lib/data";

export const Route = createFileRoute("/anomalies")({
  head: () => ({
    meta: [
      { title: "이상 탐지 검토 | MIL-LOGIX AI 데모" },
      { name: "description", content: "소모량 z-score 이상과 재고 불일치 항목 검토 (합성 데이터)" },
      { property: "og:title", content: "이상 탐지 검토 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "합성 데이터 기반 이상 탐지 결과" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const a = data.anomaly_detection;

function Page() {
  const [memo, setMemo] = useState<string | null>(null);
  const z = a.consumption_anomalies.map((x) => ({ ...x, abs: x.z }));
  return (
    <div className="space-y-6">
      <PageHeader code="AD / ANOMALY REVIEW" title="이상 탐지 검토" desc="소모량 이상(|z| ≥ 3)과 재고 차이를 구분해 표시합니다. 조사·재고 변경은 실행되지 않습니다." />
      <Grid cols={3}>
        <Kpi label="소모 이상" value={`${a.consumption_anomalies.length}`} unit="건" status="warn" />
        <Kpi label="재고 불일치" value={`${a.inventory_discrepancies.length}`} unit="건" status="warn" />
        <Kpi label="최대 |z|" value={`${Math.max(...z.map((x) => Math.abs(x.z)))}`} sub="차량 엔진오일(L)" status="bad" />
      </Grid>
      <Grid cols={2}>
        <Panel title="소모량 z-score" meta="기준선 ±3">
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={z}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="item" {...axis} />
                <YAxis {...axis} domain={[-5, 5]} />
                <Tooltip {...chartTooltip} />
                <ReferenceLine y={3} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
                <ReferenceLine y={-3} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
                <ReferenceLine y={0} stroke="var(--muted-foreground)" />
                <Bar dataKey="z">{z.map((x) => <Cell key={x.item} fill={x.z > 0 ? "var(--chart-4)" : "var(--chart-2)"} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="소모 이상 목록">
          <DataTable
            head={["품목", "z", "방향", ""]}
            rows={a.consumption_anomalies.map((x) => [
              <span className="font-sans">{x.item}</span>,
              x.z,
              <StatusTag status={x.z > 0 ? "bad" : "warn"} label={x.direction} />,
              <button className="rounded-sm border px-2 py-0.5 font-sans text-xs hover:bg-accent" onClick={() => setMemo(`${x.item}: z=${x.z} (${x.direction}). 소모 기록·훈련 일정·입력 오류 여부를 담당자가 확인하는 것을 권고합니다(데모 메모).`)}>검토 메모</button>,
            ])}
          />
        </Panel>
      </Grid>
      <Panel title="재고 불일치" meta="단위: 품목별 원본 단위">
        <DataTable
          head={["품목", "차이", "부호 정의", ""]}
          rows={a.inventory_discrepancies.map(([item, d]) => [
            <span className="font-sans">{item as string}</span>,
            <span className={(d as number) < 0 ? "text-destructive" : "text-warning"}>{(d as number) > 0 ? "+" : ""}{fmt(d as number)}</span>,
            <StatusTag status="info" label="부호 정의 확인 필요" />,
            <button className="rounded-sm border px-2 py-0.5 font-sans text-xs hover:bg-accent" onClick={() => setMemo(`${item}: 차이 ${d}. 장부/실물 기준이 원본에 정의되지 않았습니다. 실사 기록 대조가 필요합니다(데모 메모).`)}>검토 메모</button>,
          ])}
        />
      </Panel>
      {memo && <Note status="info" title="검토 메모 (읽기 전용)">{memo}</Note>}
      <Note status="warn" title="실행 기능 없음">이 화면의 버튼은 메모 보기만 제공하며 조사 착수·재고 수정을 수행하지 않습니다.</Note>
    </div>
  );
}
