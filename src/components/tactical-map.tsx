import { useEffect, useState } from "react";
import { Boxes, Radio, RotateCcw, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { nodes, links, statusColor } from "@/lib/overview";

export function TacticalMap({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const [layer, setLayer] = useState<"supply" | "data">("supply");
  const [zoom, setZoom] = useState(1);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const visibleLinks = links.filter(([a]) => layer === "data" ? a === "c2" : a !== "c2");
  const selectNode = (id: string) => { onSelect(id); };
  return (
    <section className="tactical-canvas flex min-w-0 flex-col" aria-label="전술 보급망" data-ready={ready}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2"><span className="h-1.5 w-1.5 bg-primary" /><h2 className="text-sm font-semibold">전술 보급망</h2><span className="font-mono text-[10px] text-muted-foreground">2D / SYNTHETIC</span></div>
        <div className="flex gap-1" aria-label="지도 표시 계층">
          <Button size="sm" variant={layer === "supply" ? "secondary" : "ghost"} aria-pressed={layer === "supply"} onClick={() => setLayer("supply")}><Boxes />보급</Button>
          <Button size="sm" variant={layer === "data" ? "secondary" : "ghost"} aria-pressed={layer === "data"} onClick={() => setLayer("data")}><Radio />데이터</Button>
        </div>
      </div>
      <div className="relative min-h-[350px] flex-1 overflow-hidden lg:min-h-[390px]">
        <svg viewBox={`${410 - 410 / zoom} ${220 - 220 / zoom} ${820 / zoom} ${440 / zoom}`} className="absolute inset-0 h-full w-full" role="group" aria-label="2D 전술 개요도 (합성)">
          <defs>
            <pattern id="tactical-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="var(--map-grid)" strokeWidth="0.7" /></pattern>
            <marker id="route-arrow" viewBox="0 0 10 10" refX="20" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10" fill="var(--muted-foreground)" /></marker>
          </defs>
          <rect x="-400" y="-300" width="1600" height="1100" fill="var(--map-background)" />
          <path d="M25 80L210 15L330 70L260 155L80 190ZM415 350L545 280L615 355L510 435Z" fill="var(--map-terrain)" />
          <path d="M425 -20C350 55 430 120 385 190S420 305 370 450" fill="none" stroke="var(--map-water)" strokeWidth="14" />
          <path d="M425 -20C350 55 430 120 385 190S420 305 370 450" fill="none" stroke="var(--chart-2)" strokeWidth="1" opacity="0.3" />
          <rect width="820" height="440" fill="url(#tactical-grid)" />
          <path d="M60 380L250 250L450 255L760 65M70 55L260 170L500 280L755 390" fill="none" stroke="var(--map-road)" strokeWidth="4" />
          <line x1="620" y1="35" x2="620" y2="405" stroke="var(--muted-foreground)" strokeDasharray="5 8" opacity="0.4" />
          <g fill="var(--muted-foreground)" fontSize="10" fontFamily="var(--font-mono)"><text x="35" y="32">REAR AREA</text><text x="315" y="32">SUPPORT AREA</text><text x="640" y="32">FORWARD / 가상</text><text x="24" y="414">가상 배치 · 실제 좌표 아님</text></g>
          {visibleLinks.map(([a, b, st]) => {
            const p = nodes.find(n => n.id === a), q = nodes.find(n => n.id === b);
            if (!p || !q) return null;
            const active = selected === a || selected === b;
            return <g key={a + b} opacity={active ? 1 : 0.45}>
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={statusColor[st]} strokeWidth={active ? 2.5 : 1.5} strokeDasharray={st === "bad" ? "9 6" : st === "warn" ? "3 5" : undefined} markerEnd="url(#route-arrow)" />
              {layer === "supply" && <circle r="3" fill={statusColor[st]} className="map-flow"><animateMotion dur="6s" repeatCount="indefinite" path={`M${p.x},${p.y} L${q.x},${q.y}`} /></circle>}
            </g>;
          })}
          {layer === "supply" && <g transform="translate(410,135)"><rect x="-34" y="-12" width="68" height="22" rx="3" fill="var(--background)" stroke="var(--destructive)" /><text textAnchor="middle" y="3" fontSize="10" fill="var(--destructive)">수송 지연 3</text></g>}
          {nodes.map(n => {
            const on = selected === n.id;
            return <g key={n.id} transform={`translate(${n.x},${n.y})`} className="map-node cursor-pointer" tabIndex={0} role="button" aria-label={`${n.label} 상세 보기`} aria-pressed={on} onClick={() => selectNode(n.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectNode(n.id); } }}>
              <title>{`${n.label} · ${n.kind}`}</title>
              {on && <><rect x="-33" y="-33" width="66" height="66" rx="2" fill="var(--primary)" opacity="0.08" /><path d="M-34 -21V-34H-21M21 -34H34V-21M34 21V34H21M-21 34H-34V21" stroke="var(--primary)" strokeWidth="2" fill="none" /></>}
              <rect x="-22" y="-18" width="44" height="36" rx="2" fill="var(--background)" stroke={on ? "var(--primary)" : statusColor[n.status]} strokeWidth="2" />
              {n.id === "b1" || n.id === "b2" ? <path d="M-17 -13L17 13M17 -13L-17 13" stroke={statusColor[n.status]} strokeWidth="1.5" /> : n.id === "c2" ? <g stroke={statusColor[n.status]} fill="none"><circle r="8" /><path d="M-14 0H14M0 -13V13" /></g> : n.id === "water" ? <path d="M0 -11C-17 7 -8 12 0 12S17 7 0 -11Z" fill="none" stroke={statusColor[n.status]} strokeWidth="1.5" /> : <g stroke={statusColor[n.status]} fill="none"><path d="M-12 10V-6L0 -12L12 -6V10Z" /><path d="M-5 10V0H5V10M-12 -5H12" /></g>}
              <circle cx="23" cy="-19" r="4" fill={statusColor[n.status]} stroke="var(--background)" strokeWidth="2" />
              <rect x="-54" y="38" width="108" height="21" rx="2" fill="var(--map-background)" opacity="0.94" />
              <text y="52" textAnchor="middle" fontSize="12" fontWeight="600" fill={on ? "var(--primary)" : "var(--foreground)"}>{n.label}</text>
            </g>;
          })}
        </svg>
        <div className="absolute bottom-3 right-3 flex flex-col border bg-background/90">
          <Button variant="ghost" size="icon" aria-label="지도 확대" title="지도 확대" disabled={zoom >= 1.6} onClick={() => setZoom(z => Math.min(1.6, z + 0.2))}><Plus /></Button>
          <Button variant="ghost" size="icon" aria-label="지도 축소" title="지도 축소" disabled={zoom <= 1} onClick={() => setZoom(z => Math.max(1, z - 0.2))}><Minus /></Button>
          <Button variant="ghost" size="icon" aria-label="지도 초기화" title="지도 초기화" onClick={() => { setZoom(1); setLayer("supply"); onSelect("asp"); }}><RotateCcw /></Button>
        </div>
        <div className="absolute right-4 top-4 flex flex-col items-center font-mono text-[10px] text-muted-foreground" aria-label="북쪽"><span>N</span><span className="text-base text-foreground">↑</span></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-[10px] text-muted-foreground">
        <div className="flex gap-3"><span className="flex items-center gap-1.5"><i className="w-4 border-t border-ok" />정상</span><span className="flex items-center gap-1.5"><i className="w-4 border-t border-dotted border-warning" />주의</span><span className="flex items-center gap-1.5"><i className="w-4 border-t border-dashed border-destructive" />미달</span></div><span>7개 거점 · {layer === "supply" ? "보급 흐름" : "데이터 연결"}</span>
      </div>
    </section>
  );
}
