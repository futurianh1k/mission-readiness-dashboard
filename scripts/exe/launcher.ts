// Single-file desktop launcher for the MIL-LOGIX AI demo.
//
// The compiled executable embeds the whole production build (`.output/`): the Bun
// server, client bundles, synthetic data and GLB models. On first start it extracts
// that build once into a per-user cache keyed by BUILD_ID, then runs the same Nitro
// server that `bun run start` runs, so the desktop and server builds share one code path.
import { existsSync, readFileSync, renameSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BUILD_ID, embeddedFiles } from "../../.exe-build/assets";

const APP_NAME = "MIL-LOGIX-AI";
const DEFAULT_PORT = 5173;
const args = new Set(process.argv.slice(2));

function dataRoot() {
  if (process.env["MLX_DATA_DIR"]) return process.env["MLX_DATA_DIR"];
  if (process.platform === "win32" && process.env["LOCALAPPDATA"]) {
    return path.join(process.env["LOCALAPPDATA"], APP_NAME);
  }
  return path.join(os.homedir(), ".local", "share", APP_NAME);
}

// Bun already autoloads `.env` from the working directory. A shortcut or a terminal may start
// the program elsewhere, so `.env` beside the executable is read too, without overriding values.
function loadEnvBesideExecutable() {
  const file = path.join(path.dirname(process.execPath), ".env");
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

async function extractBuild(root: string) {
  const target = path.join(root, "app", BUILD_ID);
  if (existsSync(path.join(target, ".complete"))) return target;

  const staging = `${target}.tmp-${process.pid}`;
  rmSync(staging, { recursive: true, force: true });
  for (const [relative, embedded] of embeddedFiles) {
    await Bun.write(path.join(staging, relative), Bun.file(embedded));
  }
  await Bun.write(path.join(staging, ".complete"), BUILD_ID);

  rmSync(target, { recursive: true, force: true });
  try {
    renameSync(staging, target);
  } catch (error) {
    // Another instance finished the same extraction first; use its copy.
    rmSync(staging, { recursive: true, force: true });
    if (!existsSync(path.join(target, ".complete"))) throw error;
  }
  return target;
}

function isPortFree(port: number, host: string) {
  return new Promise<boolean>((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.once("listening", () => probe.close(() => resolve(true)));
    probe.listen(port, host);
  });
}

async function choosePort(host: string) {
  const requested = Number.parseInt(process.env["PORT"] ?? "", 10);
  const first = Number.isInteger(requested) && requested > 0 ? requested : DEFAULT_PORT;
  for (let port = first; port < first + 20; port += 1) {
    if (await isPortFree(port, host)) return port;
  }
  throw new Error(
    `${first}~${first + 19} 포트가 모두 사용 중입니다. PORT 환경 변수로 다른 포트를 지정하세요.`,
  );
}

async function waitUntilReady(url: string) {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch(url, { method: "HEAD" });
      if (response.status < 500) return true;
    } catch {
      // Server is still starting.
    }
    await Bun.sleep(100);
  }
  return false;
}

function openBrowser(url: string) {
  const command =
    process.platform === "win32"
      ? ["cmd", "/c", "start", "", url]
      : process.platform === "darwin"
        ? ["open", url]
        : ["xdg-open", url];
  try {
    Bun.spawn(command, { stdout: "ignore", stderr: "ignore" });
  } catch {
    // No desktop browser available; the URL is printed instead.
  }
}

async function main() {
  process.title = "MIL-LOGIX AI";
  loadEnvBesideExecutable();

  const root = dataRoot();
  // Local desktop default: listen only on this PC unless HOST is set explicitly.
  const host = process.env["HOST"] || "127.0.0.1";
  const port = await choosePort(host);
  process.env["HOST"] = host;
  process.env["PORT"] = String(port);
  process.env["NODE_ENV"] ??= "production";
  process.env["AI_GUARD_STATE_PATH"] ??= path.join(root, "data", "maintenance-ai-guard.json");

  console.log("MIL-LOGIX AI · 합성 데이터 군수 의사결정 지원 데모");
  console.log("실제 군수 현황이 아니며, 모든 수치와 식별자는 모의 결과입니다.\n");

  const appDir = await extractBuild(root);
  await import(pathToFileURL(path.join(appDir, "server", "index.mjs")).href);

  const browseHost = host === "0.0.0.0" || host === "::" ? "localhost" : host;
  const url = `http://${browseHost}:${port}/`;
  const ready = await waitUntilReady(url);
  console.log(ready ? `실행 중: ${url}` : `서버 응답을 기다리는 중입니다: ${url}`);
  console.log(`데이터 위치: ${root}`);
  console.log(
    process.env["AI_MODEL"]
      ? `AI 정비 초안: ${process.env["AI_MODEL"]} @ ${process.env["AI_BASE_URL"] ?? "http://127.0.0.1:11434/v1"}`
      : "AI 정비 초안: 미설정 (실행 파일 옆 .env에 AI_MODEL 지정 시 사용)",
  );
  console.log("\n종료하려면 이 창을 닫거나 Ctrl+C를 누르세요.");

  if (ready && !args.has("--no-browser") && process.env["MLX_NO_BROWSER"] !== "1") {
    openBrowser(url);
  }
}

main().catch(async (error: unknown) => {
  console.error("\n실행하지 못했습니다:", error instanceof Error ? error.message : error);
  if (process.platform === "win32" && process.stdin.isTTY) {
    console.error("Enter 키를 누르면 창이 닫힙니다.");
    for await (const _ of console) break;
  }
  process.exit(1);
});
