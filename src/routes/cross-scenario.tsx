import { createFileRoute } from "@tanstack/react-router";
import { CascadeWorkbench } from "@/components/cascade-workbench";

export const Route = createFileRoute("/cross-scenario")({
  head: () => ({ meta: [
    { title: "연쇄 파급효과 시뮬레이터 | MIL-LOGIX AI 데모" },
    { name: "description", content: "합성 데이터의 유류·차량·수송·급수 모의 연쇄 영향을 7일 기준·가정으로 비교하는 검토 화면" },
    { property: "og:title", content: "연쇄 파급효과 시뮬레이터 | MIL-LOGIX AI 데모" },
    { property: "og:description", content: "원본 지표와 임의 가정을 분리한 크로스 시나리오 영향 비교·일별 추적" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CascadeWorkbench,
});