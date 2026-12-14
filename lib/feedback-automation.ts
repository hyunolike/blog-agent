import { z } from "zod";
import { digest } from "./rag-gate";
const schema = z.object({ question: z.string().min(1).max(4000), answer: z.string().max(50000), rating: z.enum(["up", "down"]), reason: z.string().optional(), ratedAt: z.iso.datetime(), postIds: z.array(z.number().int().positive()), chunkIds: z.array(z.string()), history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string() })) });
export type Classification = { version: 1; fingerprint: string; status: "weak" | "unlabelled" | "quarantined" | "expired"; reason: string };
export function classifyFeedback(raw: unknown): Classification {
  const base = { version: 1 as const, fingerprint: digest(JSON.stringify(raw) ?? "null") };
  if (raw === null) return { ...base, status: "expired", reason: "ttl_expired" };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ...base, status: "quarantined", reason: "invalid_record" };
  const r = parsed.data;
  const text = [r.question, r.answer, ...r.history.map(h => h.text)].join("\n");
  if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+82[- ]?|0)1[016789][- ]?\d{3,4}[- ]?\d{4}|\b\d{6}-[1-4]\d{6}\b|\[(?:EMAIL|PHONE|NAME|PII|이메일|전화번호|주민등록번호|카드번호|계좌번호|여권번호)\]/i.test(text)) return { ...base, status: "quarantined", reason: "sensitive_content" };
  if (!r.postIds.length || !r.chunkIds.length) return { ...base, status: "unlabelled", reason: "missing_sources" };
  return { ...base, status: "unlabelled", reason: r.rating === "up" ? "positive_signal" : "negative_signal" };
}
export async function processFeedback(ids: string[], deps: { read(id: string): Promise<unknown>; get(key: string): Promise<Classification | null>; save(key: string, value: Classification): Promise<void> }) {
  const counts = { saved: 0, duplicate: 0, weak: 0, unlabelled: 0, quarantined: 0, expired: 0 };
  for (const id of new Set(ids)) {
    const key = `auto:fb:${digest(id)}`;
    const result = classifyFeedback(await deps.read(id));
    const previous = await deps.get(key);
    if (previous?.fingerprint === result.fingerprint) { counts.duplicate++; continue; }
    await deps.save(key, result); // 실패 시 완료 표시를 남기지 않는다. 다음 실행에서 재처리한다.
    counts.saved++; counts[result.status]++;
  }
  return counts;
}
