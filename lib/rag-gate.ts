import { createHash } from "node:crypto";
import { z } from "zod";
import { ANSWERABLE, reciprocalRank, retrievalHit, searchInputOf, type EvalQuestion } from "@/eval/load";
import { createSearcher } from "./retrieval";
import type { BlogIndex } from "./types";

export const digest = (raw: string | Buffer) => createHash("sha256").update(raw).digest("hex");
const postSchema = z.object({ id: z.number().int().positive(), url: z.url(), title: z.string().min(1), prefix: z.array(z.string()), category: z.string(), summary: z.string(), publishedAt: z.string(), modifiedAt: z.string() });
const chunkSchema = z.object({ id: z.string().min(1), postId: z.number().int().positive(), kind: z.enum(["summary", "body"]), headingPath: z.array(z.string()), text: z.string().min(1), embedText: z.string().min(1), hash: z.string().regex(/^[a-f0-9]{64}$/), vector: z.string() });
const indexSchema = z.object({ version: z.literal(1), embeddingModel: z.string().min(1), dimensions: z.number().int().positive().max(65536), builtAt: z.iso.datetime(), posts: z.array(postSchema).min(1), chunks: z.array(chunkSchema).min(1) });
const questionSchema = z.object({ id: z.string().min(1), type: z.enum(["single", "multi", "keyword", "comparison", "paraphrase", "followup", "current", "none", "injection"]), question: z.string().min(1), expectedPostIds: z.array(z.number().int().positive()), history: z.array(z.string()).optional(), currentPostId: z.number().int().positive().optional() });
export function validateIndex(value: unknown): string[] {
  const parsed = indexSchema.safeParse(value);
  if (!parsed.success) return ["index_schema"];
  const x = parsed.data;
  const errors = new Set<string>();
  const posts = new Set(x.posts.map(p => p.id));
  if (posts.size !== x.posts.length) errors.add("duplicate_post");
  if (new Set(x.chunks.map(c => c.id)).size !== x.chunks.length) errors.add("duplicate_chunk");
  for (const c of x.chunks) {
    if (!posts.has(c.postId)) errors.add("dangling_chunk");
    if (digest(c.embedText) !== c.hash) errors.add("chunk_hash");
    if (c.vector === "") continue; // 기존 안전 필터 거부 조각은 키워드 검색만 지원한다.
    const bytes = Buffer.from(c.vector, "base64");
    if (bytes.toString("base64") !== c.vector || bytes.length !== x.dimensions * 4) { errors.add("vector_shape"); continue; }
    let norm = 0;
    for (let i = 0; i < bytes.length; i += 4) { const v = bytes.readFloatLE(i); if (!Number.isFinite(v)) errors.add("vector_nonfinite"); norm += v * v; }
    if (!(norm > 0) || !Number.isFinite(norm)) errors.add("vector_norm");
  }
  for (const id of posts) if (!x.chunks.some(c => c.postId === id)) errors.add("post_without_chunks");
  return [...errors];
}
function questions(raw: string): EvalQuestion[] {
  const result = raw.split("\n").filter(l => l.trim()).map(l => questionSchema.parse(JSON.parse(l)));
  if (!result.length || new Set(result.map(q => q.id)).size !== result.length) throw new Error("gold_schema");
  if (result.some(q => ANSWERABLE.includes(q.type) && q.expectedPostIds.length < (q.type === "multi" ? 2 : 1))) throw new Error("gold_targets");
  return result;
}
function scores(index: BlogIndex, qs: EvalQuestion[]) {
  const searcher = createSearcher(index);
  return qs.filter(q => ANSWERABLE.includes(q.type)).map(q => {
    const ids = [...new Set(searcher.search({ ...searchInputOf(q), queryVector: null }).map(c => c.post.id))];
    return { id: q.id, hit: retrievalHit(q, ids), rr: reciprocalRank(q, ids), hard: q.type !== "paraphrase" };
  });
}
export type Baseline = { version: 1; goldHash: string; searchConfigHash: string; codeHash?: string; embeddingModel: string; dimensions: number; allowedEmptyVectors: string[]; results: ReturnType<typeof scores> };
export function pinBaseline(index: BlogIndex, gold: string, searchConfigHash = "test"): Baseline {
  return { version: 1, goldHash: digest(gold), searchConfigHash, embeddingModel: index.embeddingModel, dimensions: index.dimensions, allowedEmptyVectors: index.chunks.filter(c => !c.vector).map(c => c.hash), results: scores(index, questions(gold)) };
}
export type GateReport = { version: 1; status: "pass" | "fail" | "unknown"; mode: "keyword"; corpusHash: string; goldHash: string; checks: string[]; hitRate?: number };
/** 어떤 실패도 정답을 수정하거나 모델 호출로 우회하지 않는다. */
export function evaluateGate(raw: string, gold: string, baseline: Baseline | null, kind = "content"): GateReport {
  const out: GateReport = { version: 1, status: "fail", mode: "keyword", corpusHash: digest(raw), goldHash: digest(gold), checks: [] };
  try {
    const index = JSON.parse(raw) as BlogIndex;
    out.checks.push(...validateIndex(index));
    if (out.checks.length) return out;
    const qs = questions(gold);
    if (!baseline) return { ...out, status: "unknown", checks: ["missing_baseline"] };
    const baselineCheck = z.object({ version: z.literal(1), goldHash: z.string(), searchConfigHash: z.string(), embeddingModel: z.string(), dimensions: z.number().int().positive(), allowedEmptyVectors: z.array(z.string()), results: z.array(z.object({ id: z.string(), hit: z.boolean(), rr: z.number().min(0).max(1), hard: z.boolean() })) }).safeParse(baseline);
    if (!baselineCheck.success || new Set(baseline.results.map(r => r.id)).size !== baseline.results.length) return { ...out, status: "unknown", checks: ["invalid_baseline"] };
    if (baseline.version !== 1 || baseline.goldHash !== out.goldHash) return { ...out, checks: ["gold_changed"] };
    if (baseline.embeddingModel !== index.embeddingModel || baseline.dimensions !== index.dimensions) return { ...out, status: "unknown", checks: ["embedding_snapshot_required"] };
    if (index.chunks.some(c => !c.vector && !baseline.allowedEmptyVectors.includes(c.hash))) return { ...out, checks: ["new_missing_vector"] };
    if (kind !== "content") return { ...out, status: "unknown", checks: ["hybrid_snapshot_required"] };
    const postIds = new Set(index.posts.map(p => p.id));
    if (qs.some(q => q.expectedPostIds.some(id => !postIds.has(id)))) return { ...out, checks: ["missing_gold_target"] };
    const results = scores(index, qs);
    const old = new Map(baseline.results.map(r => [r.id, r]));
    if (old.size !== results.length || results.some(r => !old.has(r.id))) return { ...out, status: "unknown", checks: ["incomplete_baseline"] };
    const hard = results.filter(r => r.hard);
    out.hitRate = hard.filter(r => r.hit).length / hard.length;
    if (out.hitRate < 0.9) out.checks.push("hit_rate_below_90");
    if (results.some(r => { const b = old.get(r.id)!; return (b.hit && !r.hit) || r.rr + 1e-9 < b.rr; })) out.checks.push("known_target_regression");
    return { ...out, status: out.checks.length ? "fail" : "pass" };
  } catch { return { ...out, checks: ["invalid_input"] }; }
}
