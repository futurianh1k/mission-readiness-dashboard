import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Grid, Kpi, Note, PageHeader, Panel, StatusTag, type Status } from "@/components/kit";
import { data, anomalyCount } from "@/lib/data";
import { TacticalMap } from "@/components/tactical-map";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "종합 상황판 | MIL-LOGIX AI 데모" },
      { name: "description", content: "급수·정비·탄약·유류·동기화·이상탐지 합성 KPI를 한 화면에서 탐색합니다." },
      { property: "og:title", content: "종합 상황판 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "합성 데이터 기반 군수 의사결정 지원 대시보드" },
    ],
  }),
  component: Index,
});

const { scenario1: s1, scenario2: s2, scenario3: s3, scenario4: s4, scenario5: s5 } = data;

const domains: { to: "/water-demand" | "/maintenance" | "/supply-balance" | "/fuel-scenarios" | "/edge-sync" | "/anomalies"; code: string; name: string; status: Status; line: string }[] = [
  { to: "/water-demand", code: "S1", name: "급수 수요 예측", status: "warn", line: `WAPE ${s1.wape_pct}%는 양호하나 P90 커버리지 ${s1.p90_coverage_pct}% (목표 90%)` },
  { to: "/maintenance", code: "S2", name: "장갑차 예측 정비", status: "info", line: `B등급 ${s2.n_grade_B}대 · 탐지 ${s2.sim_detected}/${s2.sim_breakdowns}건 (n=5, 일반화 불가)` },
  { to: "/supply-balance", code: "S3", name: "탄약 재분배·수송", status: "bad", line: `OTIF ${s3.otif_pct}% · 지연 ${s3.delayed_shipments}건 · 리드타임 오차 ${s3.leadtime_err_pct}%` },
  { to: "/fuel-scenarios", code: "S4", name: "유류 수급 What-if", status: "warn", line: `30일 누적이 전 시나리오에서 저장용량 ${(s4.storage_cap_L / 1000).toLocaleString()}kL 초과` },
  { to: "/edge-sync", code: "S5", name: "에지 단절·동기화", status: "warn", line: `일치율 ${s5.sync_match_pct}% (n=${s5.n_items}) · 평균 편차 ${s5.mean_divergence_pct}%` },
  { to: "/anomalies", code: "AD", name: "이상 탐지 검토", status: "warn", line: `소모 이상 3건 · 재고 불일치 3건 — 검토 필요` },
];

function Index() {
  return (
    <div className="space-y-6">
      <PageHeader code="00 / OVERVIEW" title="종합 상황판" desc="도메인별 모의 결과와 한계 지표를 함께 표시합니다. 서로 다른 KPI를 임의의 종합점수로 합치지 않습니다." />
      <Grid cols={3}>
        <Kpi label="급수 WAPE" value={`${s1.wape_pct}`} unit="%" sub={`Bias ${s1.bias_pct}% · 21일 평가`} status="ok" />
        <Kpi label="급수 P90 커버리지" value={`${s1.p90_coverage_pct}`} unit="%" sub="목표 90% · 평가 21일" status="bad" />
        <Kpi label="수송 OTIF" value={`${s3.otif_pct}`} unit="%" sub={`지연 ${s3.delayed_shipments}건`} status="bad" />
        <Kpi label="정비 사전 탐지율" value={`${s2.detection_rate_pct}`} unit="%" sub="n=5 모의 표본 — 통계적 성능 아님" status="info" />
        <Kpi label="에지 동기화 일치율" value={`${s5.sync_match_pct}`} unit="%" sub={`n=${s5.n_items} · 10% 이내 판정`} status="warn" />
        <Kpi label="이상 징후" value={`${anomalyCount}`} unit="건" sub="소모 3 · 재고 차이 3" status="warn" />
      </Grid>

      <Panel title="2D 전술 개요도 (디지털 트윈)" meta="합성 · 노드 클릭 시 상세">
        <TacticalMap />
      </Panel>

      <Panel title="도메인 상태 · 검토 필요 목록" meta="상태는 모의 기준 텍스트 병기">
        <ul className="divide-y">
          {domains.map((d) => (
            <li key={d.to}>
              <Link to={d.to} className="group flex items-center gap-3 py-3 hover:bg-accent/40">
                <span className="w-8 font-mono text-xs text-primary">{d.code}</span>
                <span className="w-40 shrink-0 font-medium">{d.name}</span>
                <StatusTag status={d.status} />
                <span className="flex-1 text-sm text-muted-foreground">{d.line}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>

      <Grid cols={2}>
        <Note status="warn" title="데이터 불일치 1건 확인됨">
          탄약 후방 보충량: 보고서는 "보충 필요"로 서술하나 JSON의 <code>rear_replenish</code>는 4개 품목 모두 0입니다.{" "}
          <Link to="/data-quality" className="underline">데이터 품질 보기</Link>
        </Note>
        <Note title="종합 가용도(Ao) 미표시">
          원본 JSON에 MTBF·MTTR·MLDT 원자료가 없어 종합 가용도는 산출하지 않습니다.
        </Note>
      </Grid>
    </div>
  );
}
