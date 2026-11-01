import { useEffect, useReducer, useState } from "react";
import { ArrowRight, Clock3, Database, Network, RefreshCw, RotateCcw, Server, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Note, StatusTag } from "@/components/kit";
import { cn } from "@/lib/utils";
import { compareRecord, divergencePct, edgeNodes, edgeRecords, edgeReducer, initialEdgeState, isStale, type EdgeId, type LinkMode } from "@/lib/edge-simulation";

const modeMeta = {
  online: { label: "온라인", status: "ok", Icon: Wifi },
  intermittent: { label: "불안정", status: "warn", Icon: Wifi },
  offline: { label: "단절", status: "bad", Icon: WifiOff },
} as const;
const modes: LinkMode[] = ["online", "intermittent", "offline"];

export function EdgeTwin() {
  const [state, dispatch] = useReducer(edgeReducer, undefined, initialEdgeState);
  const [selected, setSelected] = useState<EdgeId>("brigade1");
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const node = state[selected];
  const label = edgeNodes.find(n => n.id === selected)?.label ?? "에지";
  const rows = edgeRecords.filter(r => r.node === selected);
  const pendingCount = Object.values(state).reduce((sum, n) => sum + n.pending.length, 0);
  const reviewed = edgeRecords.filter(r => state[r.node].compared);
  const matches = reviewed.filter(r => compareRecord(r.local, r.central) === "matched").length;
  const average = reviewed.length ? reviewed.reduce((sum, r) => sum + divergencePct(r.local, r.central), 0) / reviewed.length : null;
  const capped = Object.values(state).every(n => n.mode === "online" || n.cacheHours >= 96);
  const stale = isStale(node.cacheHours);

  return (
    <section className="space-y-4" aria-label="에지 통신 모의 검토" data-ready={ready}>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div><p className="font-mono text-xs text-chart-2">DIL / SYNTHETIC NETWORK</p><h2 className="mt-1 text-lg font-semibold">에지 통신 모의 검토</h2></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={!ready || capped} onClick={() => dispatch({ type: "advance" })}><Clock3 />6시간 경과</Button>
          <Button variant="ghost" size="sm" disabled={!ready} onClick={() => { dispatch({ type: "reset" }); setSelected("brigade1"); }}><RotateCcw />가정 초기화</Button>
        </div>
      </div>
      <Note title="가상 노드·가상 비교 레코드">원본은 집계 10건만 제공합니다. 아래 값은 개별 원본이 아닌 정규화 비교지수와 모의 큐이며, 실제 통신·수불 기록·재고 변경은 없습니다.</Note>
      <div className="grid grid-cols-2 gap-4 border-y py-4 lg:grid-cols-4" aria-live="polite">
        {[
          ["미처리 스냅샷", `${pendingCount} / 10`, "중복 없는 최신 기록 · 가정"],
          ["비교 완료", `${reviewed.length} / 10`, reviewed.length ? `일치 ${matches} · 검토 ${reviewed.length - matches}` : "비교 전"],
          ["모의 일치율", reviewed.length ? `${(matches / reviewed.length * 100).toFixed(1)}%` : "—", "비교 완료 항목만 계산"],
          ["모의 평균 편차", average === null ? "—" : `${average.toFixed(2)}%`, "정규화 중앙 지수 기준"],
        ].map(([name, value, sub]) => <div key={name}><p className="text-xs text-muted-foreground">{name}</p><p className="mt-1 font-mono text-xl font-semibold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{sub}</p></div>)}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          <div className="tactical-canvas overflow-hidden border p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2 font-mono text-chart-2"><Network className="size-4" />CENTRAL ↔ EDGE</span><span className="text-muted-foreground">가상 연결망</span></div>
            <div className="mx-auto mt-6 flex max-w-md items-center justify-center gap-3 border border-chart-2/50 bg-card px-4 py-4">
              <Server className="size-8 shrink-0 text-chart-2" /><div><h3 className="font-semibold">중앙 C2</h3><p className="text-xs text-muted-foreground">기준 지수 1,000 · 읽기 전용</p></div><ShieldCheck className="ml-auto size-5 text-chart-2" />
            </div>
            <svg viewBox="0 0 520 96" className="mx-auto h-24 w-full max-w-xl" aria-hidden="true">
              {edgeNodes.map(({ id }, index) => <path key={id} d={`M260 0 V32 H${index === 0 ? 130 : 390} V96`} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={state[id].mode === "online" ? undefined : state[id].mode === "offline" ? "4 10" : "8 5"} className={cn(state[id].mode === "online" ? "text-ok" : state[id].mode === "offline" ? "text-destructive" : "text-warning")} />)}
            </svg>
            <div className="grid grid-cols-2 gap-3">
              {edgeNodes.map(({ id, label: name }) => {
                const n = state[id]; const m = modeMeta[n.mode];
                return <Button key={id} variant="outline" aria-label={`${name} 선택`} aria-pressed={selected === id} disabled={!ready} onClick={() => setSelected(id)} className={cn("h-auto min-h-36 w-full flex-col gap-2 whitespace-normal p-3", selected === id && "border-primary bg-primary/5")}>
                  <Database className="size-6 text-chart-2" /><span className="text-sm font-semibold">{name}</span><StatusTag status={m.status} label={m.label} /><span className={cn("font-mono text-xs", isStale(n.cacheHours) ? "text-warning" : "text-muted-foreground")}>캐시 {n.cacheHours}h · 큐 {n.pending.length}</span>
                </Button>;
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground"><span>실선: 온라인</span><span>점선: 불안정·단절</span><span>시간 상한: 96h</span></div>
          </div>
        </div>
        <aside className="space-y-4" aria-label="선택 에지 상세">
          <div className="border-b pb-3"><p className="text-xs text-muted-foreground">선택 노드</p><h3 className="mt-1 text-base font-semibold">{label}</h3></div>
          <div className="space-y-2"><p className="text-xs text-muted-foreground">통신 상태 가정</p><div className="flex flex-wrap gap-1">
            {modes.map(mode => { const m = modeMeta[mode]; return <Button key={mode} size="sm" variant={node.mode === mode ? "secondary" : "outline"} aria-pressed={node.mode === mode} disabled={!ready} onClick={() => dispatch({ type: "mode", node: selected, mode })}><m.Icon />{m.label}</Button>; })}
          </div></div>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">최종 비교 후 캐시 나이</dt><dd className="font-mono">{node.cacheHours}h</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">미처리 스냅샷</dt><dd className="font-mono">{node.pending.length} / 5</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">비교 상태</dt><dd>{node.compared ? "완료" : "미비교"}</dd></div>
          </dl>
          <Note status={stale ? "warn" : "info"} title={stale ? "캐시 72시간 경과 경고" : "캐시 경고 기준: 72시간"}>{stale ? "오래된 가상 기록입니다. 재연결 후 비교 검토가 필요합니다." : "온라인 전환만으로 캐시·큐를 지우지 않습니다."}</Note>
          <Button className="w-full" disabled={!ready || node.mode !== "online"} onClick={() => dispatch({ type: "sync", node: selected })}><RefreshCw />{node.compared ? "동기화 다시 비교" : "동기화 비교"}</Button>
          <p className="text-xs text-muted-foreground">{node.mode !== "online" ? "온라인 상태에서만 비교 가능합니다." : "일치 항목은 큐에서 제외하고, 불일치는 검토 대기로 남깁니다."}</p>
        </aside>
      </div>
      <div className="border-t pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><ArrowRight className="size-4 text-primary" />{label} · 동기화 비교 매트릭스</h3><span className="text-xs text-muted-foreground">가상 비교지수 · 중앙 기준 대비 편차 ≤ 10%</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground">{["모의 ID / 기록", "중앙 지수", "로컬 지수", "절대 편차", "비교 결과", "큐 상태"].map(h => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr></thead><tbody>
          {rows.map(r => { const result = compareRecord(r.local, r.central); return <tr key={r.id} className="border-b last:border-0"><td className="px-2 py-3"><span className="block font-mono text-[11px] text-muted-foreground">{r.id}</span>{r.label}</td><td className="px-2 font-mono">{r.central.toLocaleString("ko-KR")}</td><td className="px-2 font-mono">{r.local.toLocaleString("ko-KR")}</td><td className="px-2 font-mono">{node.compared ? `${divergencePct(r.local, r.central).toFixed(1)}%` : "—"}</td><td className="px-2"><StatusTag status={!node.compared ? "info" : result === "matched" ? "ok" : "warn"} label={!node.compared ? "미비교" : result === "matched" ? "일치" : "수동 검토"} /></td><td className="px-2 text-xs text-muted-foreground">{node.pending.includes(r.id) ? node.compared ? "검토 대기" : "전송 대기" : node.compared ? "비교 완료" : "큐 없음"}</td></tr>; })}
        </tbody></table></div>
        <p className="mt-2 text-xs text-muted-foreground">지수는 수량·단위가 없는 예시입니다. 불안정 상태의 큐 증가 속도와 단절 시간은 데모 가정이며 기록 수정·충돌 병합 기능은 없습니다.</p>
      </div>
    </section>
  );
}