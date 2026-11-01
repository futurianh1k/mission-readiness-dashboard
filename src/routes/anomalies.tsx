import { createFileRoute } from "@tanstack/react-router";
import { InvestigationWorkbench } from "@/components/investigation-workbench";

export const Route = createFileRoute("/anomalies")({
  head: () => ({
    meta: [
      { title: "이상 탐지 조사 워크벤치 | MIL-LOGIX AI 데모" },
      { name: "description", content: "합성 군수 데이터의 이상 검토 큐, 객체 관계, 원본 근거 및 읽기 전용 모의 검토 이력 탐색" },
      { property: "og:title", content: "이상 탐지 조사 워크벤치 | MIL-LOGIX AI 데모" },
      { property: "og:description", content: "소모 이상과 재고 차이를 객체 관계와 원본 근거로 탐색하는 합성 데이터 조사 화면" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvestigationWorkbench,
});