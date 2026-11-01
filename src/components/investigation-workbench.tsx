import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, CheckCheck, Database, FileSearch, GitBranch, ListFilter, RotateCcw, Search, ShieldAlert, Workflow } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { axis, chartTooltip, DataTable, fmt, Note, StatusTag } from "@/components/kit";
import { data, AS_OF } from "@/lib/data";
import { caseObjects, initialReviewState, recordReview, reviewCases, reviewStatusLabels, type CaseKind, type ObjectKey } from "@/lib/investigation";
import { cn } from "@/lib/utils";

const icons = { source: Database, item: Boxes, evidence: FileSearch, review: Workflow };

export function InvestigationWorkbench() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [selectedId, setSelectedId] = useState(reviewCases[2]?.id ?? "AD-C1");
  const [objectId, setObjectId] = useState<ObjectKey>("evidence");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | CaseKind>("all");
  const [reviewState, setReviewState] = useState(initialReviewState);
  const [tab, setTab] = useState<"evidence" | "history">("evidence");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [outcome, setOutcome] = useState<"reviewing" | "reviewed">("reviewing");
  const selected = reviewCases.find(c => c.id === selectedId);
  if (!selected) return null;
  const objects = caseObjects(selected);
  const object = objects.find(o => o.id === objectId);
  const status = reviewState.statuses[selected.id] ?? "new";
  const visible = reviewCases.filter(c => (filter === "all" || c.kind === filter) && `${c.item} ${c.id}`.toLowerCase().includes(query.toLowerCase()));
  const history = reviewState.events.filter(e => e.caseId === selected.id);
  const completed = Object.values(reviewState.statuses).filter(s => s === "reviewed").length;
  function reset() { setReviewState(initialReviewState()); setNote(""); setAck(false); }
  return (
    <div className="space-y-5" data-investigation-ready={ready}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <p className="font-mono text-xs text-primary">AD / INVESTIGATION WORKSPACE</p>
          <h1 className="mt-1 text-2xl font-bold">이상 탐지 조사 워크벤치</h1>
          <p className="mt-1 text-xs text-muted-foreground">합성 데이터 · 객체 관계는 검토용 연결이며, 원인을 입증하지 않습니다.</p>
        </div>
        <Button variant="outline" size="sm" onClick={reset}><RotateCcw />모의 검토 초기화</Button>
      </header>

      <div className="grid grid-cols-2 divide-x divide-border border-y bg-card/50 lg:grid-cols-4">
        {[["검토 대상", "06", "소모 3 · 재고 3"], ["최대 |z|", "4.5", "차량 엔진오일(L)"], ["모의 검토 완료", `${completed} / 6`, "현재 화면 세션"], ["원본 기준일", AS_OF, "SYNTHETIC / READ ONLY"]].map(([label, value, sub]) => (
          <div key={label} className="min-w-0 p-3"><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 break-words font-mono text-lg font-semibold">{value}</p><p className="mt-1 text-[10px] text-muted-foreground">{sub}</p></div>
        ))}
      </div>

      <div className="investigation-layout border-y">
        <section aria-label="이상 검토 큐" className="min-w-0 border-b bg-card/40 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between border-b px-3 py-3"><h2 className="flex items-center gap-2 text-sm font-semibold"><ListFilter className="h-4 w-4 text-primary" />검토 큐</h2><span className="font-mono text-xs text-muted-foreground">{visible.length} / 6</span></div>
          <div className="space-y-2 p-3">
            <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="검토 항목 검색" value={query} onChange={e => setQuery(e.target.value)} placeholder="품목 또는 ID 검색" className="pl-8 text-xs" /></div>
            <div className="flex gap-1" aria-label="검토 종류">
              {([ ["all", "전체"], ["consumption", "소모"], ["inventory", "재고"] ] as const).map(([key, label]) => <Button key={key} size="sm" variant={filter === key ? "secondary" : "ghost"} aria-pressed={filter === key} onClick={() => setFilter(key)} className="flex-1 px-1">{label}</Button>)}
            </div>
          </div>
          <div className="max-h-[440px] overflow-y-auto">
            {visible.map(c => <Button key={c.id} variant="ghost" onClick={() => { setSelectedId(c.id); setObjectId("evidence"); }} aria-pressed={c.id === selected.id} className={cn("h-auto w-full justify-start whitespace-normal rounded-none border-t border-l-2 border-l-transparent p-3 text-left", selected.id === c.id && "border-l-primary bg-accent/60")}>
              <div className="w-full min-w-0">
                <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-muted-foreground"><span>{c.id}</span><span className={c.kind === "consumption" && c.value > 0 ? "text-destructive" : "text-warning"}>{c.kind === "consumption" ? `z ${c.value}` : `${c.value > 0 ? "+" : ""}${fmt(c.value)}`}</span></div>
                <p className="my-1.5 text-xs font-medium">{c.item}</p>
                <p className="text-[10px] text-muted-foreground">{c.kind === "consumption" ? `소모 ${c.direction}` : "재고 불일치"} · {reviewStatusLabels[reviewState.statuses[c.id] ?? "new"]}</p>
              </div>
            </Button>)}
            {visible.length === 0 && <p className="p-5 text-xs text-muted-foreground">일치하는 검토 항목이 없습니다.</p>}
          </div>
        </section>

        <section className="min-w-0 border-b lg:border-b-0 lg:border-r" aria-label="객체 관계 탐색">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"><h2 className="flex items-center gap-2 text-sm font-semibold"><GitBranch className="h-4 w-4 text-primary" />객체 관계</h2><span className="font-mono text-[10px] text-muted-foreground">4 OBJECTS · 3 LINKS</span></div>
          <div className="px-4 pt-4"><p className="font-mono text-[10px] text-primary">{selected.id} / {selected.kind === "consumption" ? "CONSUMPTION" : "INVENTORY"}</p><h3 className="mt-1 text-lg font-semibold">{selected.item}</h3></div>
          <div className="investigation-graph relative m-3 grid min-h-[340px] grid-cols-2 grid-rows-2 gap-x-8 gap-y-20 p-4">
            <svg viewBox="0 0 400 340" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              <path d="M100 75 H300 V260 H100" fill="none" stroke="var(--border)" strokeWidth="2" />
              <circle cx="200" cy="75" r="4" fill="var(--chart-2)" /><circle cx="300" cy="170" r="4" fill="var(--warning)" /><circle cx="200" cy="260" r="4" fill="var(--primary)" />
            </svg>
            {[objects[0], objects[1], objects[3], objects[2]].map(o => { const Icon = icons[o.id]; return <Button key={o.id} variant="outline" onClick={() => setObjectId(o.id)} aria-label={`객체 ${o.type}`} aria-pressed={objectId === o.id} className={cn("relative z-10 h-full min-h-24 flex-col items-start justify-center gap-2 whitespace-normal p-3 text-left", objectId === o.id && "border-primary bg-accent ring-1 ring-primary/30")}><span className="flex items-center gap-2 text-[10px] text-muted-foreground"><Icon className="text-chart-2" />{o.type}</span><span className="break-words text-xs font-semibold">{o.label}</span></Button>; })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2 font-mono text-[10px] text-muted-foreground"><span>JSON → 품목</span><span>품목 → 탐지 근거</span><span>근거 → 모의 검토</span></div>
          <div className="flex items-start gap-2 px-4 py-3 text-[11px] text-muted-foreground"><ShieldAlert className="h-4 w-4 shrink-0 text-warning" />부대·창고·센서 소속과 원인 정보는 제공되지 않았습니다.</div>
        </section>

        <section className="min-w-0 bg-card/40" aria-label="객체 상세">
          <div className="border-b px-4 py-3"><h2 className="text-sm font-semibold">객체 상세 <span className="ml-2 font-mono text-[10px] text-muted-foreground">OBJECT 360</span></h2></div>
          <div className="space-y-4 p-4">
            {object && <div><p className="text-[10px] text-chart-2">{object.type}</p><h3 className="mt-1 break-words text-base font-semibold">{object.label}</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{object.detail}</p></div>}
            <StatusTag status={status === "reviewed" ? "info" : "warn"} label={reviewStatusLabels[status]} />
            <div className="flex border-b" aria-label="객체 정보 보기"><Button size="sm" variant="ghost" className={cn("rounded-none", tab === "evidence" && "border-b-2 border-primary text-primary")} aria-pressed={tab === "evidence"} onClick={() => setTab("evidence")}>근거·출처</Button><Button size="sm" variant="ghost" className={cn("rounded-none", tab === "history" && "border-b-2 border-primary text-primary")} aria-pressed={tab === "history"} onClick={() => setTab("history")}>검토 이력 ({history.length})</Button></div>
            {tab === "evidence" ? <div className="space-y-3 text-xs"><dl className="space-y-3"><div><dt className="text-muted-foreground">원본 값</dt><dd className="mt-1 font-mono text-base text-warning">{selected.kind === "consumption" ? `z = ${selected.value}` : `${selected.value > 0 ? "+" : ""}${fmt(selected.value)}`}</dd></div><div><dt className="text-muted-foreground">원본 위치</dt><dd className="mt-1 break-all font-mono text-[10px]">{selected.sourcePath}</dd></div><div><dt className="text-muted-foreground">판단 한계</dt><dd className="mt-1 leading-relaxed">{selected.kind === "consumption" ? "원시 시계열 없음 · z-score만으로 원인 확정 불가" : "차이 부호 정의 없음 · 손실 또는 잉여 확정 불가"}</dd></div></dl><Link to="/data-quality" className="inline-flex items-center gap-1 text-primary">데이터 품질 검토<ArrowRight className="h-3 w-3" /></Link></div> : <div className="max-h-52 space-y-3 overflow-y-auto text-xs">{history.length === 0 && <p className="text-muted-foreground">모의 검토 이력이 없습니다.</p>}{history.map(e => <div key={e.step} className="border-l-2 border-chart-2 pl-3"><p className="font-mono text-[10px] text-muted-foreground">STEP {String(e.step).padStart(2, "0")} · {reviewStatusLabels[e.status]}</p><p className="mt-1 break-words leading-relaxed">{e.note}</p></div>)}</div>}
            <div className="border-t pt-3"><p className="flex items-center gap-1 text-xs font-semibold"><FileSearch className="h-3.5 w-3.5 text-primary" />검토 제안 (정적 예시)</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{selected.suggestion}</p></div>
            <Button className="w-full" onClick={() => { setNote(""); setAck(false); setOutcome("reviewing"); setOpen(true); }}><Workflow />모의 검토 작성</Button>
            <p className="text-[10px] text-muted-foreground">재고·운영 상태 변경 없음 · 새로고침 시 이력 초기화</p>
          </div>
        </section>
      </div>

      <details className="border-y">
        <summary className="cursor-pointer py-3 text-sm font-semibold">원본 분석 · z-score 차트 및 재고 차이 6건</summary>
        <div className="grid gap-4 pb-4 xl:grid-cols-2">
          <div className="h-64 min-w-0"><ResponsiveContainer><BarChart data={data.anomaly_detection.consumption_anomalies}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="item" {...axis} /><YAxis {...axis} domain={[-5, 5]} /><Tooltip {...chartTooltip} /><ReferenceLine y={3} stroke="var(--muted-foreground)" strokeDasharray="4 4" /><ReferenceLine y={-3} stroke="var(--muted-foreground)" strokeDasharray="4 4" /><ReferenceLine y={0} stroke="var(--muted-foreground)" /><Bar dataKey="z">{data.anomaly_detection.consumption_anomalies.map(c => <Cell key={c.item} fill={c.z > 0 ? "var(--chart-4)" : "var(--chart-2)"} />)}</Bar></BarChart></ResponsiveContainer></div>
          <DataTable head={["품목", "原 값", "종류"]} rows={reviewCases.map(c => [<span className="font-sans">{c.item}</span>, c.value, c.kind === "consumption" ? "z-score" : "재고 차이 (부호 미정의)"])} />
        </div>
      </details>
      <Note status="info" title="합성 데이터 · 모의 조사">관계선과 검토 객체는 예시입니다. 검토 제안은 AI 추론이 아니며 승인·발주·수송·재고 수정은 수행하지 않습니다.</Note>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>모의 검토 작성</SheetTitle><SheetDescription>{selected.id} · {selected.item}<br />현재 화면에서만 유지되는 데모 기록입니다.</SheetDescription></SheetHeader>
          <form className="mt-6 space-y-5" onSubmit={e => { e.preventDefault(); setReviewState(s => recordReview(s, selected.id, outcome, note, ack)); setOpen(false); setTab("history"); }}>
            <div><p className="mb-2 text-xs font-semibold">검토 상태</p><div className="grid grid-cols-2 gap-2">{(["reviewing", "reviewed"] as const).map(s => <Button key={s} type="button" size="sm" variant={outcome === s ? "secondary" : "outline"} aria-pressed={outcome === s} onClick={() => setOutcome(s)}>{reviewStatusLabels[s]}</Button>)}</div></div>
            <div className="border-y py-3 text-xs leading-relaxed"><p className="font-semibold">원본 근거</p><p className="mt-1 text-muted-foreground">{selected.kind === "consumption" ? `z ${selected.value} · ${selected.direction}` : `재고 차이 ${fmt(selected.value)} · 부호 정의 확인 필요`}</p></div>
            <div><label htmlFor="review-note" className="text-xs font-semibold">검토 메모</label><Textarea id="review-note" required maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="대조할 기록과 판단의 한계를 작성하세요" className="mt-2 min-h-32" /><p className="mt-1 text-right font-mono text-[10px] text-muted-foreground">{note.length} / 500</p></div>
            <label className="flex items-start gap-3 text-xs leading-relaxed"><Checkbox checked={ack} onCheckedChange={v => setAck(v === true)} aria-label="모의 검토이며 실제 변경 없음 확인" className="mt-0.5" />모의 검토이며 실제 재고 변경·업무 승인·명령 실행이 없음을 확인합니다.</label>
            <Button type="submit" className="w-full" disabled={!ack || !note.trim()}><CheckCheck />모의 검토 기록</Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}