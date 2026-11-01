/** Browser-only demonstration. No transport, persistence, or operational writes. */
export type LinkMode = "online" | "intermittent" | "offline";
export type EdgeId = "brigade1" | "brigade2";
export type ReviewState = "uncompared" | "matched" | "review";
export const edgeRules = { staleHours: 72, maxHours: 96, stepHours: 6, tolerancePct: 10 } as const;
export const edgeNodes: { id: EdgeId; label: string }[] = [
  { id: "brigade1", label: "1여단 에지" },
  { id: "brigade2", label: "2여단 에지" },
];
const differences = [2, 4, 5, 6, 7, 8, 9, 10, 14, 16.5];
const names = ["급수 수불", "유류 잔량", "탄약 수불", "정비 자재", "의무 물자"];
export const edgeRecords = differences.map((difference, index) => ({
  id: `DEMO-${String(index + 1).padStart(2, "0")}`,
  node: (index % 2 === 0 ? "brigade1" : "brigade2") as EdgeId,
  label: names[Math.floor(index / 2)] ?? "모의 기록",
  central: 1000,
  local: 1000 + difference * 10,
}));
export function divergencePct(local: number, central: number) {
  if (!Number.isFinite(local) || !Number.isFinite(central) || central <= 0) throw new RangeError("Positive central reference required");
  return Math.abs(local - central) / central * 100;
}
export function compareRecord(local: number, central: number): ReviewState {
  return divergencePct(local, central) <= edgeRules.tolerancePct ? "matched" : "review";
}
export interface EdgeNodeState {
  mode: LinkMode;
  cacheHours: number;
  elapsedHours: number;
  pending: string[];
  compared: boolean;
}
export type EdgeState = Record<EdgeId, EdgeNodeState>;
export function initialEdgeState(): EdgeState {
  return {
    brigade1: { mode: "online", cacheHours: 0, elapsedHours: 0, pending: [], compared: false },
    brigade2: { mode: "online", cacheHours: 0, elapsedHours: 0, pending: [], compared: false },
  };
}
export function isStale(hours: number) { return hours >= edgeRules.staleHours; }
export type EdgeAction =
  | { type: "mode"; node: EdgeId; mode: LinkMode }
  | { type: "advance" }
  | { type: "sync"; node: EdgeId }
  | { type: "reset" };
export function edgeReducer(state: EdgeState, action: EdgeAction): EdgeState {
  if (action.type === "reset") return initialEdgeState();
  if (action.type === "mode") {
    const node = state[action.node];
    return { ...state, [action.node]: { ...node, mode: action.mode } };
  }
  if (action.type === "sync") {
    const node = state[action.node];
    if (node.mode !== "online") return state;
    const conflicts = edgeRecords.filter(r => r.node === action.node && compareRecord(r.local, r.central) === "review");
    return { ...state, [action.node]: { ...node, cacheHours: 0, elapsedHours: 0, compared: true, pending: conflicts.map(r => r.id) } };
  }
  const next = { ...state };
  for (const { id } of edgeNodes) {
    const node = state[id];
    if (node.mode === "online") continue;
    const elapsedHours = Math.min(edgeRules.maxHours, node.elapsedHours + edgeRules.stepHours);
    const cacheHours = Math.min(edgeRules.maxHours, node.cacheHours + edgeRules.stepHours);
    // One unique latest snapshot per slot, not a real transaction count.
    const slots = Math.min(5, Math.floor(elapsedHours / (node.mode === "offline" ? 6 : 12)));
    const records = edgeRecords.filter(r => r.node === id).slice(0, slots);
    next[id] = { ...node, elapsedHours, cacheHours, compared: false, pending: [...new Set([...node.pending, ...records.map(r => r.id)])] };
  }
  return next;
}