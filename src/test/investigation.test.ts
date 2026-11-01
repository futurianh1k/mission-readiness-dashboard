import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { caseObjects, initialReviewState, recordReview, reviewCases } from "@/lib/investigation";

describe("read-only synthetic investigation", () => {
  it("preserves all six original anomaly values and source associations", () => {
    expect(reviewCases.map(c => c.value)).toEqual([3.8, -3.2, 4.5, -1200, 340, -85]);
    expect(new Set(reviewCases.map(c => c.id)).size).toBe(6);
    const first = reviewCases[0];
    if (!first) throw new Error("Missing original case");
    expect(caseObjects(first).map(o => o.id)).toEqual(["source", "item", "evidence", "review"]);
  });
  it("rejects missing acknowledgment, empty notes and unknown cases", () => {
    const state = initialReviewState();
    expect(recordReview(state, "AD-C1", "reviewed", "대조", false)).toBe(state);
    expect(recordReview(state, "AD-C1", "reviewed", "  ", true)).toBe(state);
    expect(recordReview(state, "invalid", "reviewed", "대조", true)).toBe(state);
  });
  it("records ordered session-only reviews without mutating original inventory or old state", () => {
    const original = JSON.stringify(data);
    const initial = initialReviewState();
    const started = recordReview(initial, "AD-I1", "reviewing", " 실사 대조 필요 ", true);
    const completed = recordReview(started, "AD-I1", "reviewed", "부호 정의 확인", true);
    expect(initial.events).toEqual([]);
    expect(started.statuses["AD-I1"]).toBe("reviewing");
    expect(completed.statuses["AD-I1"]).toBe("reviewed");
    expect(completed.events.map(e => e.step)).toEqual([1, 2]);
    expect(completed.events[0]?.note).toBe("실사 대조 필요");
    expect(JSON.stringify(data)).toBe(original);
    expect(initialReviewState()).toEqual({ statuses: {}, events: [] });
  });
});