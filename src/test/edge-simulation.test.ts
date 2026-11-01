import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { compareRecord, divergencePct, edgeRecords, edgeReducer, initialEdgeState, isStale } from "@/lib/edge-simulation";

describe("synthetic edge review rules", () => {
  it("preserves source aggregates independently of demonstration actions", () => {
    expect(data.scenario5).toEqual({ n_items: 10, sync_match_pct: 80, mean_divergence_pct: 8.15 });
    expect(edgeRecords).toHaveLength(10);
    expect(edgeRecords.filter(r => compareRecord(r.local, r.central) === "matched")).toHaveLength(8);
    expect(edgeRecords.reduce((sum, r) => sum + divergencePct(r.local, r.central), 0) / 10).toBeCloseTo(8.15);
  });
  it("includes the 10 percent comparison boundary", () => {
    expect(compareRecord(1100, 1000)).toBe("matched");
    expect(compareRecord(1101, 1000)).toBe("review");
    expect(compareRecord(899, 1000)).toBe("review");
    expect(() => divergencePct(1000, 0)).toThrow(RangeError);
  });
  it("warns at 72 hours, not at 71", () => {
    expect(isStale(71)).toBe(false);
    expect(isStale(72)).toBe(true);
    expect(isStale(96)).toBe(true);
  });
  it("accumulates offline snapshots every 6h, intermittent every 12h, without duplicates", () => {
    let state = edgeReducer(initialEdgeState(), { type: "mode", node: "brigade1", mode: "offline" });
    state = edgeReducer(state, { type: "mode", node: "brigade2", mode: "intermittent" });
    state = edgeReducer(state, { type: "advance" });
    expect(state.brigade1.pending).toEqual(["DEMO-01"]);
    expect(state.brigade2.pending).toEqual([]);
    state = edgeReducer(state, { type: "advance" });
    expect(state.brigade1.pending).toHaveLength(2);
    expect(state.brigade2.pending).toEqual(["DEMO-02"]);
    for (let i = 0; i < 20; i++) state = edgeReducer(state, { type: "advance" });
    expect(state.brigade1.pending).toHaveLength(5);
    expect(state.brigade1.cacheHours).toBe(96);
    expect(state.brigade2.cacheHours).toBe(96);
  });
  it("does not treat reconnect as synchronization and refuses sync while disconnected", () => {
    let state = edgeReducer(initialEdgeState(), { type: "mode", node: "brigade1", mode: "offline" });
    state = edgeReducer(state, { type: "advance" });
    expect(edgeReducer(state, { type: "sync", node: "brigade1" })).toBe(state);
    state = edgeReducer(state, { type: "mode", node: "brigade1", mode: "online" });
    expect(state.brigade1.cacheHours).toBe(6);
    expect(state.brigade1.pending).toHaveLength(1);
  });
  it("compares only selected node; resets cache age but retains conflicts for read-only review", () => {
    const state = edgeReducer(initialEdgeState(), { type: "sync", node: "brigade1" });
    expect(state.brigade1.pending).toEqual(["DEMO-09"]);
    expect(state.brigade1.compared).toBe(true);
    expect(state.brigade1.cacheHours).toBe(0);
    expect(state.brigade2.compared).toBe(false);
    const both = edgeReducer(state, { type: "sync", node: "brigade2" });
    expect(both.brigade2.pending).toEqual(["DEMO-10"]);
    expect(edgeReducer(both, { type: "advance" })).toEqual(both);
    expect(edgeReducer(both, { type: "reset" })).toEqual(initialEdgeState());
  });
});