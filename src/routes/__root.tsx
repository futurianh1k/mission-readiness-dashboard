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
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Droplets,
  Wrench,
  Boxes,
  Fuel,
  RefreshCw,
  ScanSearch,
  Database,
  ShieldAlert,
  Network,
  Sun,
  Moon,
  Type,
} from "lucide-react";

import appCss from "../styles.css?url";
import { AS_OF } from "../lib/data";
import {
  DEFAULT_FONT_SCALE,
  DEFAULT_THEME,
  fontScaleMeta,
  persistFontScale,
  persistTheme,
  preferenceInitScript,
  readStoredFontScale,
  readStoredTheme,
  type FontScale,
  type ThemeMode,
} from "../lib/preferences";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-mono text-7xl font-bold">404</h1>
        <p className="mt-4 text-muted-foreground">요청한 화면을 찾을 수 없습니다.</p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          종합 상황판으로
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">화면을 불러오지 못했습니다</h1>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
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
      {
        name: "description",
        content: "합성 데이터 기반 군수물자 관리 의사결정 지원 대시보드 데모",
      },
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
    <html
      lang="ko"
      className={DEFAULT_THEME}
      data-font-scale={DEFAULT_FONT_SCALE}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferenceInitScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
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

const fontScales: FontScale[] = ["normal", "large", "xlarge"];

function DisplayControls() {
  const [theme, setTheme] = useState<ThemeMode>(DEFAULT_THEME);
  const [fontScale, setFontScale] = useState<FontScale>(DEFAULT_FONT_SCALE);

  useEffect(() => {
    setTheme(readStoredTheme());
    setFontScale(readStoredFontScale());
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    persistTheme(next);
  };

  const changeFontScale = (next: FontScale) => {
    setFontScale(next);
    persistFontScale(next);
  };

  return (
    <div className="space-y-2 border-t px-3 py-3" aria-label="화면 표시 설정">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">테마</span>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "라이트 테마로 전환" : "다크 테마로 전환"}
          aria-pressed={theme === "light"}
          className="inline-flex items-center gap-1.5 rounded-sm border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
        >
          {theme === "dark" ? (
            <Sun className="h-3.5 w-3.5 text-warning" aria-hidden />
          ) : (
            <Moon className="h-3.5 w-3.5 text-primary" aria-hidden />
          )}
          {theme === "dark" ? "라이트" : "다크"}
        </button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Type className="h-3.5 w-3.5" aria-hidden />
          글자
        </span>
        <div
          className="inline-flex rounded-sm border bg-background p-0.5"
          role="group"
          aria-label="글자 크기 선택"
        >
          {fontScales.map((scale) => (
            <button
              key={scale}
              type="button"
              onClick={() => changeFontScale(scale)}
              aria-pressed={fontScale === scale}
              title={`글자 크기: ${fontScaleMeta[scale].label}`}
              className={`rounded-sm px-2 py-0.5 font-mono text-xs transition-colors ${
                fontScale === scale
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {fontScaleMeta[scale].short}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div
        className="sticky top-0 z-30 flex items-center justify-center gap-2 border-b border-warning/50 bg-warning px-4 py-2 text-center text-xs font-semibold text-warning-foreground"
        role="note"
      >
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden />
        합성 데이터 데모 — 실제 군수 현황이 아닙니다. 모든 수치·식별자는 모의 결과이며, 권고는 실행
        명령이 아닙니다.
      </div>
      <div className="flex min-h-[calc(100vh-36px)] flex-col md:flex-row">
        <aside className="flex flex-col border-b bg-card/85 md:sticky md:top-[36px] md:h-[calc(100vh-36px)] md:w-56 md:shrink-0 md:border-b-0 md:border-r xl:w-64">
          <div className="border-b px-4 py-4">
            <p className="font-mono text-lg font-bold text-primary">MIL-LOGIX AI</p>
            <p className="text-xs text-muted-foreground">의사결정 지원 · DEMO v1.0</p>
          </div>
          <nav className="flex flex-1 gap-1 overflow-x-auto p-2 md:flex-col md:overflow-y-auto">
            {nav.map(({ to, label, code, Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                className="flex shrink-0 items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground border-l-2 border-primary" }}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="font-mono text-xs text-primary">{code}</span>
                {label}
              </Link>
            ))}
          </nav>
          <DisplayControls />
          <div className="hidden border-t px-4 py-3 font-mono text-xs leading-relaxed text-muted-foreground md:block">
            기준일 {AS_OF}
            <br />
            데이터: SYNTHETIC
            <br />
            읽기 전용 · 상태 변경 없음
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-6 xl:p-8">
          <Outlet />
          <footer className="mt-10 border-t pt-4 text-sm text-muted-foreground">
            본 화면은 합성 데이터 기반 데모입니다. 실제 부대·장비·재고·운용 상태를 나타내지 않으며,
            작전 배치·실시간 이동 경로를 다루지 않습니다.
          </footer>
        </main>
      </div>
    </QueryClientProvider>
  );
}
