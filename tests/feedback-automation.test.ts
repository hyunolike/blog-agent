import { describe, expect, it } from "vitest";
import { classifyFeedback, processFeedback } from "@/lib/feedback-automation";
const record = { question: "Redis 검색", answer: "답 [1]", postIds: [1], chunkIds: ["a"], history: [], responseId: "id", rating: "down", reason: "retrieval", ratedAt: "2026-12-14T00:00:00Z" };
describe("private feedback automation", () => {
  it("keeps only weak labels and fingerprints, never question or gold targets", () => {
    const x = classifyFeedback(record);
    expect(x.status).toBe("unlabelled");
    expect(JSON.stringify(x)).not.toMatch(/Redis|답|expectedPostIds|question/);
    expect(classifyFeedback({ ...record, question: "name@example.com" }).status).toBe("quarantined");
    expect(classifyFeedback({ ...record, postIds: [] }).reason).toBe("missing_sources");
    expect(classifyFeedback(null).status).toBe("expired");
    for (const token of ["이메일", "전화번호", "주민등록번호", "카드번호", "계좌번호", "여권번호"]) expect(classifyFeedback({ ...record, question: `[${token}] 질문` }).status).toBe("quarantined");
  });
  it("retries failed persistence and deduplicates only successful writes", async () => {
    const saved = new Map(); let broken = true;
    const deps = { read: async () => record, get: async (k: string) => saved.get(k) ?? null, save: async (k: string, v: unknown) => { if (broken) throw Error("redis"); saved.set(k, v); } };
    await expect(processFeedback(["id"], deps)).rejects.toThrow("redis");
    expect(saved.size).toBe(0);
    broken = false;
    expect((await processFeedback(["id"], deps)).saved).toBe(1);
    expect((await processFeedback(["id"], deps)).duplicate).toBe(1);
  });
});
