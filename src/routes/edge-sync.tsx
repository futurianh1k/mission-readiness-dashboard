import { createFileRoute } from "@tanstack/react-router";
import { Grid, Kpi, Note, PageHeader, Panel } from "@/components/kit";
import { data } from "@/lib/data";

export const Route = createFileRoute("/edge-sync")({
  head: () => ({
    meta: [
      { title: "S5 에지 단절·동기화 | MIL-LOGIX AI 데모" },
      { name: "description", content: "에지 노드 재연결 후 동기화 일치율·평균 편차 (합성 데이터)" },
      { property: "og:title", content: "S5 에지 단절·동기화 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "합성 데이터 기반 에지 동기화 결과" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const s = data.scenario5;

function Page() {
  const matched = Math.round((s.n_items * s.sync_match_pct) / 100);
  return (
    <div className="space-y-6">
      <PageHeader code="S5 / EDGE SYNC" title="에지 단절 및 동기화" desc="통신 단절 기간 동안 에지 노드의 로컬 추정과 재연결 후 중앙 기록의 차이를 요약합니다." />
      <Grid cols={3}>
        <Kpi label="동기화 대상" value={`${s.n_items}`} unit="건" />
        <Kpi label="일치율" value={`${s.sync_match_pct}`} unit="%" status="warn" sub={`${matched}/${s.n_items}건 · 편차 10% 이내 판정`} />
        <Kpi label="평균 편차" value={`${s.mean_divergence_pct}`} unit="%" status="warn" />
      </Grid>
      <Panel title="일치 판정 요약" meta="개별 항목 데이터 미제공">
        <div className="flex gap-1.5" role="img" aria-label={`${s.n_items}건 중 ${matched}건 일치, ${s.n_items - matched}건 불일치`}>
          {Array.from({ length: s.n_items }).map((_, i) => (
            <div key={i} className={`flex h-12 flex-1 items-center justify-center rounded-sm border font-mono text-xs ${i < matched ? "border-ok/40 bg-ok/15 text-ok" : "border-destructive/40 bg-destructive/15 text-destructive"}`}>
              {i < matched ? "일치" : "불일치"}
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">집계 비율만 시각화한 것이며, 블록 순서는 특정 품목을 의미하지 않습니다.</p>
      </Panel>
      <Grid cols={2}>
        <Panel title="판정 기준 (보고서)">
          <ul className="space-y-2 text-sm">
            <li>· 로컬 추정 vs 중앙 기록 편차 <b>10% 이내</b> → 일치</li>
            <li>· 캐시 데이터 <b>72시간</b> 경과 시 경고 표시 권고</li>
            <li>· 불일치 항목은 재연결 후 수동 검토 우선</li>
          </ul>
        </Panel>
        <Note title="표시 범위 제한">JSON에 개별 10건과 캐시 시각이 없어 산점도나 항목별 stale 상태는 구성하지 않았습니다.</Note>
      </Grid>
    </div>
  );
}
