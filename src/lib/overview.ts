import { data } from "@/lib/data";
import type { Status } from "@/components/kit";

const { scenario1: s1, scenario2: s2, scenario3: s3, scenario4: s4, scenario5: s5 } = data;

export type NodeT = {
  id: string; label: string; kind: string; x: number; y: number; status: Status;
  to: "/water-demand" | "/maintenance" | "/supply-balance" | "/fuel-scenarios" | "/edge-sync" | "/anomalies";
  facts: [string, string][]; note: string;
};

export const nodes: NodeT[] = [
  { id: "c2", label: "중앙 C2", kind: "지휘·데이터 허브", x: 120, y: 200, status: "warn", to: "/edge-sync",
    facts: [["동기화 대상", `${s5.n_items}건`], ["일치율", `${s5.sync_match_pct}%`], ["평균 편차", `${s5.mean_divergence_pct}%`]],
    note: "재연결 후 불일치 항목 수동 검토 우선." },
  { id: "rear", label: "후방 보급창", kind: "탄약·유류 비축", x: 300, y: 110, status: "warn", to: "/fuel-scenarios",
    facts: [["유류 저장용량", `${(s4.storage_cap_L / 1000).toLocaleString()}kL`], ["30일 누적", "전 시나리오 용량 초과"]],
    note: "후방 보충량은 JSON상 0 — 보고서와 불일치." },
  { id: "asp", label: "전방 ASP", kind: "탄약 보급소", x: 500, y: 200, status: "bad", to: "/supply-balance",
    facts: [["OTIF", `${s3.otif_pct}%`], ["지연 수송", `${s3.delayed_shipments}건`], ["리드타임 오차", `${s3.leadtime_err_pct}%`]],
    note: "배차 지연 2 · 통제 구간 1 (보고서 서술)." },
  { id: "water", label: "급수 지원소", kind: "급수", x: 300, y: 310, status: "warn", to: "/water-demand",
    facts: [["WAPE", `${s1.wape_pct}%`], ["P90 커버리지", `${s1.p90_coverage_pct}% / 목표 90%`]],
    note: "점예측은 양호, 불확실성 구간은 과소." },
  { id: "maint", label: "정비대", kind: "장갑차 정비", x: 500, y: 340, status: "info", to: "/maintenance",
    facts: [["B등급", `${s2.n_grade_B}대`], ["사전 탐지", `${s2.sim_detected}/${s2.sim_breakdowns}건`], ["일괄 정비 완료", `D+${s2.batch_completion_day}`]],
    note: "n=5 모의 표본 — 일반화 불가." },
  { id: "b1", label: "1여단", kind: "전방 부대", x: 700, y: 120, status: "warn", to: "/anomalies",
    facts: [["소모 이상", "검토 필요"], ["탄약 순값", "품목별 상이"]], note: "이상 탐지 화면에서 상세 검토." },
  { id: "b2", label: "2여단", kind: "전방 부대", x: 700, y: 290, status: "warn", to: "/anomalies",
    facts: [["재고 불일치", "검토 필요"], ["탄약 순값", "품목별 상이"]], note: "이상 탐지 화면에서 상세 검토." },
];

export const links: [string, string, Status][] = [
  ["c2", "rear", "warn"], ["c2", "water", "ok"], ["rear", "asp", "bad"], ["asp", "b1", "bad"],
  ["asp", "b2", "warn"], ["water", "b2", "ok"], ["maint", "b2", "ok"], ["maint", "b1", "ok"], ["c2", "maint", "ok"],
];

export const statusColor: Record<Status, string> = {
  ok: "var(--ok)", warn: "var(--warning)", bad: "var(--destructive)", info: "var(--muted-foreground)",
};

