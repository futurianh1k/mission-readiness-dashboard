import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, chartTooltip, DataTable, Grid, Kpi, Note, PageHeader, Panel, StatusTag } from "@/components/kit";
import { data } from "@/lib/data";
import { VehicleTwin } from "@/components/vehicle-twin";

export const Route = createFileRoute("/maintenance")({
  head: () => ({
    meta: [
      { title: "S2 육군 다차종 정비 | MIL-LOGIX AI 데모" },
      { name: "description", content: "원본 장갑차 120대 분석과 별도 K2·K808·K9 합성 예시의 3D 장비군 정비 검토" },
      { property: "og:title", content: "S2 육군 다차종 정비 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "전차·차륜장갑차·자주포 장비군별 개념 형상과 센서 계통 연결을 탐색하는 합성 데모" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const s = data.scenario2;

function Page() {
  const grades = [
    { g: "A(긴급)", n: s.n_grade_A, c: "var(--chart-4)" },
    { g: "B(높음)", n: s.n_grade_B, c: "var(--chart-3)" },
    { g: "C(보통)", n: s.n_grade_C, c: "var(--chart-2)" },
    { g: "D(낮음)", n: s.n_grade_D, c: "var(--chart-5)" },
  ];
  return (
    <div className="space-y-6">
      <PageHeader code="S2 / ARMY MULTI-PLATFORM MRO" title="육군 다차종 정비" desc="원본 장갑차 분석과 K2·K808·K9 확장 합성 예시를 분리해 검토합니다. 실제 정비 규정·장비 진단을 대체하지 않습니다." />
      <Panel title="장비군별 3D 정비 검토" meta="육군 · 원본 / 확장 예시 분리"><VehicleTwin /></Panel>
      <h2 className="border-t pt-5 text-base font-semibold">원본 분석 · 차종 미제공 장갑차 120대</h2>
      <Grid>
        <Kpi label="B등급 (높음)" value={`${s.n_grade_B}`} unit="대" sub="A등급 0대" status="warn" />
        <Kpi label="사전 탐지" value={`${s.sim_detected}/${s.sim_breakdowns}`} unit="건" sub="n=5 모의 표본 — 일반화 불가" status="info" />
        <Kpi label="일괄 정비 완료" value={`D+${s.batch_completion_day}`} sub={`훈련 시작 D+${s.training_starts_D}`} status="ok" />
        <Kpi label="정비 전 가용 / 필요" value={`${s.available_before_maint}/${s.required_vehicles}`} unit="대" sub={s.readiness_ok ? "필요 대수 충족(모의)" : "부족"} status="ok" />
      </Grid>
      <Grid cols={2}>
        <Panel title="위험 등급 분포" meta="n=120 · 합성">
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={grades}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="g" {...axis} />
                <YAxis {...axis} />
                <Tooltip {...chartTooltip} formatter={(v: number) => `${v}대`} />
                <Bar dataKey="n">{grades.map((g) => <Cell key={g.g} fill={g.c} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="정비 일정 가정 (보고서 서술)">
          <ul className="space-y-2 text-sm">
            <li>· 동시 정비 용량 12대, 대당 5일 소요</li>
            <li>· B등급 14대 → 2배치 처리, <b className="font-mono">D+{s.batch_completion_day}</b> 완료</li>
            <li>· 훈련 시작 <b className="font-mono">D+{s.training_starts_D}</b> 전 여유 11일</li>
            <li>· 필요 {s.required_vehicles}대 / 정비 전 가용 {s.available_before_maint}대</li>
          </ul>
          <div className="mt-4">
            <Note title="부품 MLDT: 데이터 미제공 / 연계 필요">부품 재고·리드타임 필드가 원본에 없어 병목 경고를 생성하지 않습니다.</Note>
          </div>
        </Panel>
      </Grid>
      <Panel title="위험 상위 10대" meta="차량번호는 합성 식별자(DEMO)">
        <DataTable
          head={["#", "차량번호", "위험 점수", "등급", "엔진시간(h)", "RUL(h)", "RUL(일, 추정)", "센서 플래그"]}
          rows={s.top10_vehicles.map((v, i) => [
            i + 1,
            <span>{v.vehicle_no} <span className="text-[10px] text-muted-foreground">DEMO</span></span>,
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-16 rounded bg-muted"><div className="h-full rounded bg-warning" style={{ width: `${v.risk_score * 100}%` }} /></div>
              {v.risk_score.toFixed(3)}
            </div>,
            <StatusTag status="warn" label={v.grade} />,
            v.engine_hours.toLocaleString(),
            v.rul_hours,
            v.rul_days_est,
            <span className="font-sans text-xs">{v.sensor_flags.join(" · ")}</span>,
          ])}
        />
      </Panel>
      <Note status="warn" title="해석 주의">탐지율 100%는 고장 5건에 대한 모의 결과이며 통계적 성능을 확정하지 않습니다. 모델 추정과 정비 판단은 분리되어야 합니다.</Note>
    </div>
  );
}
