import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import {
  LayoutDashboard, Droplets, Wrench, Boxes, Fuel, RefreshCw, ScanSearch, Database, ShieldAlert, Network,
} from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AS_OF } from "../lib/data";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-mono text-7xl font-bold">404</h1>
        <p className="mt-4 text-muted-foreground">요청한 화면을 찾을 수 없습니다.</p>
        <Link to="/" className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          종합 상황판으로
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">화면을 불러오지 못했습니다</h1>
        <button
          onClick={() => { router.invalidate(); reset(); }}
          className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          다시 시도
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MIL-LOGIX AI 군수 의사결정 지원 데모" },
      { name: "description", content: "합성 데이터 기반 군수물자 관리 의사결정 지원 대시보드 데모" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

const nav = [
  { to: "/", label: "종합 상황판", code: "00", Icon: LayoutDashboard },
  { to: "/cross-scenario", label: "연쇄 파급효과", code: "XS", Icon: Network },
  { to: "/water-demand", label: "급수 수요 예측", code: "S1", Icon: Droplets },
  { to: "/maintenance", label: "육군 다차종 정비", code: "S2", Icon: Wrench },
  { to: "/supply-balance", label: "탄약 재분배·수송", code: "S3", Icon: Boxes },
  { to: "/fuel-scenarios", label: "유류 수급 What-if", code: "S4", Icon: Fuel },
  { to: "/edge-sync", label: "에지 단절·동기화", code: "S5", Icon: RefreshCw },
  { to: "/anomalies", label: "이상 탐지 검토", code: "AD", Icon: ScanSearch },
  { to: "/data-quality", label: "데이터 품질", code: "DQ", Icon: Database },
] as const;

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="sticky top-0 z-30 flex items-center justify-center gap-2 border-b border-warning/50 bg-warning px-4 py-1.5 text-center text-xs font-semibold text-warning-foreground" role="note">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
        합성 데이터 데모 — 실제 군수 현황이 아닙니다. 모든 수치·식별자는 모의 결과이며, 권고는 실행 명령이 아닙니다.
      </div>
      <div className="flex min-h-[calc(100vh-30px)] flex-col md:flex-row">
        <aside className="border-b bg-card/80 md:sticky md:top-[30px] md:h-[calc(100vh-30px)] md:w-52 md:shrink-0 md:border-b-0 md:border-r xl:w-60">
          <div className="border-b px-4 py-4">
            <p className="font-mono text-lg font-bold text-primary">MIL-LOGIX AI</p>
            <p className="text-[11px] text-muted-foreground">의사결정 지원 · DEMO v1.0</p>
          </div>
          <nav className="flex gap-1 overflow-x-auto p-2 md:flex-col">
            {nav.map(({ to, label, code, Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                className="flex shrink-0 items-center gap-2 rounded-sm px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground border-l-2 border-primary" }}
              >
                <Icon className="h-4 w-4" aria-hidden />
                <span className="font-mono text-[10px] text-primary">{code}</span>
                {label}
              </Link>
            ))}
          </nav>
          <div className="hidden px-4 py-3 font-mono text-[10px] leading-relaxed text-muted-foreground md:block">
            기준일 {AS_OF}<br />데이터: SYNTHETIC<br />읽기 전용 · 상태 변경 없음
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-5 xl:p-7">
          <Outlet />
          <footer className="mt-10 border-t pt-4 text-xs text-muted-foreground">
            본 화면은 합성 데이터 기반 데모입니다. 실제 부대·장비·재고·운용 상태를 나타내지 않으며, 작전 배치·실시간 이동 경로를 다루지 않습니다.
          </footer>
        </main>
      </div>
    </QueryClientProvider>
  );
}
