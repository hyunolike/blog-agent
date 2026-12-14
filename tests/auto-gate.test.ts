import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateGate, pinBaseline, validateIndex } from "@/lib/rag-gate";
import type { BlogIndex } from "@/lib/types";

const raw = readFileSync("data/index.json", "utf8");
const gold = readFileSync("eval/questions.jsonl", "utf8");
const index = JSON.parse(raw) as BlogIndex;
const baseline = () => pinBaseline(index, gold);

describe("automatic RAG gate", () => {
  it("accepts the existing corpus without a model API", () => {
    const report = evaluateGate(raw, gold, baseline());
    expect(report.status).toBe("pass");
    expect(report.mode).toBe("keyword");
    expect(report.corpusHash).toMatch(/^[a-f0-9]{64}$/);
  });
  it("does not silently approve changed gold or missing baseline", () => {
    expect(evaluateGate(raw, gold + "\n", baseline()).status).toBe("fail");
    expect(evaluateGate(raw, gold, null).status).toBe("unknown");
  });
  it("holds unsupported hybrid-required changes without making calls", () => {
    expect(evaluateGate(raw, gold, baseline(), "backend").status).toBe("unknown");
  });
  it("rejects missing expected posts rather than rewriting labels", () => {
    const changed = structuredClone(index);
    const id = JSON.parse(gold.split("\n")[0]!).expectedPostIds[0];
    changed.posts = changed.posts.filter(p => p.id !== id);
    changed.chunks = changed.chunks.filter(c => c.postId !== id);
    expect(evaluateGate(JSON.stringify(changed), gold, baseline()).status).toBe("fail");
  });
  it("rejects corrupt vectors, hashes, duplicate IDs and dangling chunks", () => {
    for (const alter of [
      (x: BlogIndex) => { x.chunks[0]!.vector = "broken"; },
      (x: BlogIndex) => { x.chunks[0]!.hash = "0".repeat(64); },
      (x: BlogIndex) => { x.chunks.push(x.chunks[0]!); },
      (x: BlogIndex) => { x.chunks[0]!.postId = 999999; },
    ]) {
      const x = structuredClone(index); alter(x);
      expect(validateIndex(x).length).toBeGreaterThan(0);
    }
  });
  it("returns fail for invalid JSON instead of throwing", () => {
    expect(evaluateGate("{", gold, baseline()).status).toBe("fail");
  });
  it("rejects newly missing vectors even when keyword retrieval stays healthy", () => {
    const x = structuredClone(index); x.chunks.forEach(c => { c.vector = ""; });
    expect(evaluateGate(JSON.stringify(x), gold, baseline()).checks).toContain("new_missing_vector");
  });
});
