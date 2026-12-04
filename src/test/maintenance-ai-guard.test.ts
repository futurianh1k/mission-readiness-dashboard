// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  recordMaintenanceAiBlock,
  reserveMaintenanceAiRequest,
} from "@/lib/maintenance-ai/guard.server";

describe("maintenance AI request reservations", () => {
  let dir: string;
  let legacy: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "maintenance-guard-"));
    legacy = path.join(dir, "state.json");
    vi.stubEnv("AI_GUARD_STATE_PATH", legacy);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("shares the cooldown across connections and admits a request at ten seconds", () => {
    expect(reserveMaintenanceAiRequest().status).toBe(200);
    vi.advanceTimersByTime(9_999);
    expect(reserveMaintenanceAiRequest().status).toBe(429);
    vi.advanceTimersByTime(1);
    expect(reserveMaintenanceAiRequest().status).toBe(200);
  });

  it("retains a gateway block beyond the cooldown", () => {
    expect(reserveMaintenanceAiRequest().status).toBe(200);
    recordMaintenanceAiBlock(403, "denied", null);
    vi.advanceTimersByTime(60_000);
    expect(reserveMaintenanceAiRequest().status).toBe(403);
  });

  it("imports a pre-existing block once", () => {
    writeFileSync(
      legacy,
      JSON.stringify({
        blockedStatus: 402,
        blockedMessage: "billing",
        blockedType: null,
        lastRequestAt: null,
      }),
    );
    expect(reserveMaintenanceAiRequest().status).toBe(402);
    rmSync(legacy);
    expect(reserveMaintenanceAiRequest().status).toBe(402);
  });

  it("fails closed while the legacy state cannot be read", () => {
    writeFileSync(legacy, "{");
    expect(reserveMaintenanceAiRequest).toThrow();
    expect(reserveMaintenanceAiRequest).toThrow();
  });
});
