import { createFileRoute } from "@tanstack/react-router";
import { DataTable, Grid, Kpi, Note, PageHeader, Panel, StatusTag, type Status } from "@/components/kit";
import { AS_OF, SOURCE_FILE } from "@/lib/data";

export const Route = createFileRoute("/data-quality")({
  head: () => ({
    meta: [
      { title: "데이터 품질 | MIL-LOGIX AI 데모" },
      { name: "description", content: "원본 파일, 검증 이슈, 자료 간 불일치 현황 (합성 데이터)" },
      { property: "og:title", content: "데이터 품질 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "합성 데이터 원본·검증 이슈" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const issues: { id: string; area: string; desc: string; status: Status; state: string }[] = [
  { id: "DQ-01", area: "S3 탄약", desc: "보고서 '후방 보충 필요' 서술 vs JSON rear_replenish = 0 (4개 품목)", status: "bad", state: "미확인" },
  { id: "DQ-02", area: "S1 급수", desc: "보고서 '63개 표본' 표현 vs 실제 날짜별 분위수 표본 3개", status: "warn", state: "담당자 검토 중" },
  { id: "DQ-03", area: "S2 정비", desc: "탐지율 100%는 n=5 — 통계적 성능 확정 불가", status: "warn", state: "표시 정책 반영" },
  { id: "DQ-04", area: "S4 유류", desc: "초과분 = 30일 누적 − 용량 산식 검증 일치, 보급 주기 미반영", status: "ok", state: "정정 완료" },
  { id: "DQ-05", area: "이상 탐지", desc: "재고 차이 부호(장부−실물 등) 정의 미제공", status: "warn", state: "미확인" },
  { id: "DQ-06", area: "S1 급수", desc: "급수차 22대 산정식 미제공", status: "info", state: "미확인" },
];

function Page() {
  return (
    <div className="space-y-6">
      <PageHeader code="DQ / DATA QUALITY" title="원본·검증 이슈" desc="화면 수치의 출처와 자료 간 충돌을 추적합니다. 이슈 상태는 데모용이며 실제 업무 처리 이력이 아닙니다." />
      <Grid cols={3}>
        <Kpi label="원본 파일" value="3" unit="개" sub="JSON · 보고서(docx) · PRD" />
        <Kpi label="검증 이슈" value={`${issues.length}`} unit="건" status="warn" sub="불일치 1 · 한계 표기 5" />
        <Kpi label="기준일" value={AS_OF} sub="데이터 성격: synthetic" />
      </Grid>
      <Panel title="소스" meta="읽기 전용">
        <DataTable
          head={["파일", "역할", "비고"]}
          rows={[
            [SOURCE_FILE, <span className="font-sans">화면 수치 원천</span>, <span className="font-sans">변경 없이 표시, 단위 변환은 표시 계층에서만</span>],
            ["군수물자_관리_AI_프롬프트_실행결과_보고서.docx", <span className="font-sans">서술·가정 출처</span>, <span className="font-sans">JSON과 구분해 '보고서 서술'로 표기</span>],
            ["mil_logix_prd.md", <span className="font-sans">화면 명세</span>, <span className="font-sans">v1.0</span>],
          ]}
        />
      </Panel>
      <Panel title="검증 이슈 목록">
        <DataTable
          head={["ID", "영역", "내용", "심각도", "상태(데모)"]}
          rows={issues.map((i) => [i.id, <span className="font-sans">{i.area}</span>, <span className="font-sans">{i.desc}</span>, <StatusTag status={i.status} />, <span className="font-sans text-xs">{i.state}</span>])}
        />
      </Panel>
      <Note status="warn" title="합성 데이터 고지">모든 값은 모의 실행 결과이며 실제 성과·비용 절감·준비태세 향상을 의미하지 않습니다.</Note>
    </div>
  );
}
