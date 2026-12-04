import { useEffect, useRef, useState } from "react";
import { FileText, LoaderCircle, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EquipmentProfile } from "@/lib/army-equipment";

export function MaintenanceSummary({ profile }: { profile: EquipmentProfile }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "stopped" | "error">("idle");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);
  const generate = async () => {
    if (active.current) return;
    const controller = new AbortController(); active.current = controller;
    setText(""); setError(""); setStatus("loading");
    try {
      const response = await fetch("/api/maintenance-summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ equipmentId: profile.id }), signal: controller.signal });
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message ?? "AI 요청을 완료하지 못했습니다."); }
      if (!response.body) throw new Error("AI 응답이 비어 있습니다.");
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ""; let completed = false;
      while (true) {
        const chunk = await reader.read(); buffer += decoder.decode(chunk.value, { stream: !chunk.done });
        const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "error") throw new Error(event.message);
          if (event.type === "text" && active.current === controller) setText(value => value + event.text);
          if (event.type === "done") completed = true;
        }
        if (chunk.done) break;
      }
      if (!completed) throw new Error("초안 생성이 완료되지 않았습니다.");
      if (active.current === controller) setStatus("done");
    } catch (failure) {
      if (active.current !== controller) return;
      if (controller.signal.aborted) setStatus("stopped");
      else { setError(failure instanceof Error ? failure.message : "AI 요청을 완료하지 못했습니다."); setStatus("error"); }
    } finally { if (active.current === controller) active.current = null; }
  };
  return <section className="border-b pb-4" aria-label="AI 정비 요약 초안">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText className="size-4 text-primary" />{profile.name} · AI 정비 요약 초안</h3>
      {status === "loading" ? <Button size="sm" variant="outline" onClick={() => active.current?.abort()}><Square />생성 중지</Button> : <Button size="sm" variant="outline" onClick={generate}><FileText />{text ? "초안 다시 생성" : "정비 요약 생성"}</Button>}
    </div>
    <p className="mt-2 text-xs text-warning">합성 데이터 기반 AI 초안 · 정비 판단은 담당 정비관이 확인해야 합니다.</p>
    <p className="mt-1 text-xs text-muted-foreground">{profile.focus} · 차종 전체 계통·센서 경보 기준 · 미승인</p>
    <div className="mt-3 min-h-16 whitespace-pre-wrap break-words text-sm leading-relaxed" aria-live="polite" aria-busy={status === "loading"}>
      {text || (status === "loading" ? <span className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />초안 작성 중…</span> : <span className="text-muted-foreground">생성된 초안 없음</span>)}
    </div>
    {status === "done" && <p className="mt-2 text-xs text-muted-foreground">초안 생성 완료 · 정비관 확인 대기</p>}
    {status === "stopped" && <p className="mt-2 text-xs text-warning">생성 중지 · 미완성 초안</p>}
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
  </section>;
}