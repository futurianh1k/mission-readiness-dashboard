import { data, SOURCE_FILE } from "@/lib/data";

export type CaseKind = "consumption" | "inventory";
export type CaseStatus = "new" | "reviewing" | "reviewed";
export type ReviewCase = { id: string; item: string; kind: CaseKind; value: number; direction: string; sourcePath: string; suggestion: string };
export const reviewCases: ReviewCase[] = [
  ...data.anomaly_detection.consumption_anomalies.map((r, i) => ({ id: `AD-C${i + 1}`, item: r.item, kind: "consumption" as const, value: r.z, direction: r.direction, sourcePath: `anomaly_detection.consumption_anomalies[${i}]`, suggestion: "소모 기록·훈련 일정·입력 오류 여부를 대조한 뒤 판단을 기록합니다." })),
  ...data.anomaly_detection.inventory_discrepancies.map(([item, value], i) => ({ id: `AD-I${i + 1}`, item: String(item), kind: "inventory" as const, value: Number(value), direction: "차이", sourcePath: `anomaly_detection.inventory_discrepancies[${i}]`, suggestion: "장부·실물의 차이 부호 정의를 확인하고 실사 기록을 대조합니다. 차이만으로 손실을 판단하지 않습니다." })),
];
export type ObjectKey = "source" | "item" | "evidence" | "review";
export function caseObjects(c: ReviewCase) {
  return [
    { id: "source" as const, type: "원본 데이터", label: "모의 분석 JSON", detail: SOURCE_FILE },
    { id: "item" as const, type: "물자 객체", label: c.item, detail: "원본 품목명. 담당 부대·창고·차량 연결 정보는 원본에 없습니다." },
    { id: "evidence" as const, type: "탐지 근거", label: c.kind === "consumption" ? `z = ${c.value} · ${c.direction}` : `재고 차이 ${c.value > 0 ? "+" : ""}${c.value.toLocaleString("ko-KR")}`, detail: c.kind === "consumption" ? "원본 z-score. 탐지 기준 |z| ≥ 3. 원시 시계열과 원인 정보는 제공되지 않았습니다." : "원본 품목 단위의 차이. 장부−실물인지 실물−장부인지 정의되지 않았습니다." },
    { id: "review" as const, type: "모의 검토", label: c.id, detail: "검토 흐름을 위한 가상 객체. 관계선은 데이터 연결이며 인과관계나 운영 연결이 아닙니다." },
  ] as const;
}
export type ReviewEvent = { step: number; caseId: string; status: Exclude<CaseStatus, "new">; note: string };
export type ReviewState = { statuses: Record<string, CaseStatus>; events: ReviewEvent[] };
export function initialReviewState(): ReviewState { return { statuses: {}, events: [] }; }
export function recordReview(state: ReviewState, caseId: string, status: Exclude<CaseStatus, "new">, note: string, acknowledged: boolean): ReviewState {
  if (!acknowledged || !note.trim() || !reviewCases.some(c => c.id === caseId)) return state;
  return { statuses: { ...state.statuses, [caseId]: status }, events: [...state.events, { step: state.events.length + 1, caseId, status, note: note.trim().slice(0, 500) }] };
}
export const reviewStatusLabels: Record<CaseStatus, string> = { new: "미검토", reviewing: "검토 중", reviewed: "모의 검토 완료" };