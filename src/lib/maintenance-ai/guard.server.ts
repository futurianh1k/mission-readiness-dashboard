import { closeSync, mkdirSync, openSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import * as z from "zod";

const legacySchema = z.object({
  blockedStatus: z.union([z.literal(402), z.literal(403), z.null()]),
  blockedMessage: z.string().nullable(),
  blockedType: z.string().nullable(),
  lastRequestAt: z.number().int().nonnegative().nullable(),
});

function readLegacyState(file: string) {
  try {
    return legacySchema.parse(JSON.parse(readFileSync(file, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

// A single local SQLite transaction also serializes independent Bun workers.
function withGuard<T>(operation: (db: DatabaseSync) => T): T {
  const legacy = process.env["AI_GUARD_STATE_PATH"] || ".data/maintenance-ai-guard.json";
  const file = legacy.replace(/\.json$/i, "") + ".sqlite";
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  closeSync(openSync(file, "a", 0o600));
  const db = new DatabaseSync(file);
  try {
    db.exec(`PRAGMA busy_timeout = 2000;
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS maintenance_ai_guard (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        blocked_status INTEGER CHECK (blocked_status IN (402,403)),
        blocked_message TEXT, blocked_type TEXT, last_request_at INTEGER
      )`);
    if (!db.prepare("SELECT id FROM maintenance_ai_guard WHERE id = 1").get()) {
      const old = readLegacyState(legacy);
      db.prepare("INSERT INTO maintenance_ai_guard VALUES (1, ?, ?, ?, ?)").run(
        old?.blockedStatus ?? null,
        old?.blockedMessage ?? null,
        old?.blockedType ?? null,
        old?.lastRequestAt ?? null,
      );
    }
    const result = operation(db);
    db.exec("COMMIT");
    return result;
  } finally {
    db.close(); // Rolls back an unfinished transaction.
  }
}

export function reserveMaintenanceAiRequest(): { status: number; message?: string } {
  return withGuard((db) => {
    const state = db
      .prepare("SELECT blocked_status, last_request_at FROM maintenance_ai_guard WHERE id = 1")
      .get()!;
    if (typeof state["blocked_status"] === "number") {
      return {
        status: state["blocked_status"],
        message: "AI 접근이 제한되었습니다. 서버 관리자에게 확인하세요.",
      };
    }
    const now = Date.now();
    if (typeof state["last_request_at"] === "number" && now - state["last_request_at"] < 10_000) {
      return { status: 429, message: "잠시 후 다시 요청하세요." };
    }
    db.prepare("UPDATE maintenance_ai_guard SET last_request_at = ? WHERE id = 1").run(now);
    return { status: 200 };
  });
}

export function recordMaintenanceAiBlock(status: 402 | 403, message: string, type: string | null) {
  withGuard((db) => {
    db.prepare(
      "UPDATE maintenance_ai_guard SET blocked_status = ?, blocked_message = ?, blocked_type = ? WHERE id = 1",
    ).run(status, message, type);
  });
}
