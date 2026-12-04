import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type Status = "ok" | "warn" | "bad" | "info";

const statusMeta: Record<Status, { label: string; cls: string; Icon: typeof Info }> = {
  ok: { label: "정상(모의 기준)", cls: "text-ok border-ok/40 bg-ok/10", Icon: CheckCircle2 },
  warn: { label: "주의", cls: "text-warning border-warning/40 bg-warning/10", Icon: AlertTriangle },
  bad: { label: "미달", cls: "text-destructive border-destructive/40 bg-destructive/10", Icon: XCircle },
  info: { label: "참고", cls: "text-muted-foreground border-border bg-muted", Icon: Info },
};

export function StatusTag({ status, label }: { status: Status; label?: string }) {
  const m = statusMeta[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-xs", m.cls)}>
      <m.Icon className="h-3.5 w-3.5" aria-hidden />
      {label ?? m.label}
    </span>
  );
}

export function PageHeader({ code, title, desc }: { code: string; title: string; desc: string }) {
  return (
    <header className="mb-6 border-b pb-4">
      <p className="font-mono text-xs tracking-widest text-primary">{code}</p>
      <h1 className="mt-1 text-3xl font-bold">{title}</h1>
      <p className="mt-1.5 max-w-3xl text-base text-muted-foreground">{desc}</p>
    </header>
  );
}

export function Kpi({
  label,
  value,
  unit,
  sub,
  status,
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  status?: Status;
}) {
  return (
    <div className="rounded-md border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {status && <StatusTag status={status} />}
      </div>
      <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">
        {value}
        {unit && <span className="ml-1 text-sm text-muted-foreground">{unit}</span>}
      </p>
      {sub && <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function Panel({
  title,
  meta,
  children,
  className,
}: {
  title: string;
  meta?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-md border bg-card", className)}>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {meta && <span className="font-mono text-xs text-muted-foreground">{meta}</span>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Note({ status = "info", title, children }: { status?: Status; title: string; children: ReactNode }) {
  const m = statusMeta[status];
  return (
    <div className={cn("flex gap-3 rounded-md border p-3.5 text-sm leading-relaxed", m.cls)}>
      <m.Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <div className="mt-0.5 text-foreground/85">{children}</div>
      </div>
    </div>
  );
}

export function Grid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const c = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-2 xl:grid-cols-4" }[cols];
  return <div className={cn("grid gap-4", c)}>{children}</div>;
}

export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs font-medium text-muted-foreground">
            {head.map((h) => (
              <th key={h} className="px-2.5 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b last:border-0 hover:bg-accent/40">
              {r.map((c, j) => (
                <td key={j} className="px-2.5 py-2.5 font-mono tabular-nums">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const fmt = (n: number) => n.toLocaleString("ko-KR");

export const chartTooltip = {
  contentStyle: {
    background: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    fontSize: 13,
    fontFamily: "var(--font-mono)",
  },
  labelStyle: { color: "var(--foreground)" },
};
export const axis = { stroke: "var(--muted-foreground)", fontSize: 12 };
