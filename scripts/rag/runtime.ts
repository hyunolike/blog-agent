import { Redis } from "@upstash/redis";
import { z } from "zod";
import { setTimeout as sleep } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { VercelRelease, metadataSchema } from "@/lib/vercel-release";
import { reconcileRelease, type Deployment, type ReleaseState } from "@/lib/release-state";

function required(key: string) { const v = process.env[key]; if (!v) throw Error(`missing_${key}`); return v; }
const deploymentSchema = z.object({ id: z.string().regex(/^dpl_[\w-]+$/), url: z.string().regex(/^[a-z0-9-]+\.vercel\.app$/), metadata: metadataSchema.nullable() });
const stateSchema = z.object({ version: z.literal(1), phase: z.enum(["promotion_pending", "verifying", "verified", "rollback_pending", "rolled_back", "held"]), candidate: deploymentSchema, previous: deploymentSchema, attempts: z.number().int().min(0).max(3), consecutive: z.number().int().min(0).max(2), consecutiveFailures: z.number().int().min(0).optional(), rollbackAttempted: z.boolean(), createdAt: z.number(), reason: z.string().optional() });
export const creationSchema = z.object({ intent: z.string().uuid(), expected: metadataSchema, previous: deploymentSchema, startedAt: z.number(), deploymentId: z.string().optional() });
export async function runtime<T>(run: (ctx: Awaited<ReturnType<typeof context>>) => Promise<T>) {
  if (process.env.RAG_AUTOMATION_ENABLED !== "true" || process.env.GITHUB_ACTIONS !== "true") throw Error("automation_not_enabled_in_actions");
  const ctx = context();
  const token = randomUUID();
  const acquired = await ctx.redis.set(`${ctx.key}:lock`, token, { nx: true, ex: 1200 });
  if (!acquired) throw Error("publisher_lock_busy");
  try { return await run(ctx); }
  finally { await ctx.redis.eval("if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end", [`${ctx.key}:lock`], [token]); }
}
function context() {
  const redis = new Redis({ url: required("UPSTASH_REDIS_REST_URL"), token: required("UPSTASH_REDIS_REST_TOKEN") });
  const client = new VercelRelease({ token: required("VERCEL_TOKEN"), project: required("VERCEL_PROJECT_ID"), team: required("VERCEL_TEAM_ID"), repoId: required("RAG_GITHUB_REPO_ID"), domain: required("RAG_PRODUCTION_DOMAIN"), bypass: process.env.VERCEL_AUTOMATION_BYPASS_SECRET });
  const key = `auto:release:${client.config.project}`;
  const load = async () => { const raw = await redis.get(`${key}:state`); return raw === null ? null : stateSchema.parse(raw); };
  const save = async (s: ReleaseState) => { await redis.set(`${key}:state`, stateSchema.parse(s)); };
  const smoke = async (d: Deployment) => {
    const [, current, healthy] = await Promise.all([client.get(d.id), client.current(), client.smoke(d)]);
    if (!healthy) return false;
    return current !== d.id || await client.smoke(d, client.config.domain);
  };
  const reconcile = async (state: ReleaseState) => reconcileRelease(state, { current: () => client.current(), smoke, save, rollback: id => client.rollback(id) });
  return { redis, client, key, load, save, smoke, reconcile };
}
export type Runtime = ReturnType<typeof context>;
export async function retireCreation(ctx: Runtime, intent: z.infer<typeof creationSchema>, reason: string) {
  // 생성 ID를 알고 있고 승격 intent가 없을 때만 준비 배포를 종료할 수 있다.
  if (!intent.deploymentId) throw Error("creation_result_unknown");
  const state = await ctx.load();
  if (state?.candidate.id === intent.deploymentId || await ctx.client.current() !== intent.previous.id) throw Error("creation_may_be_promoted");
  await ctx.client.get(intent.deploymentId);
  await ctx.redis.set(`${ctx.key}:retired:${intent.intent}`, { ...intent, reason }, { ex: 90 * 86400 });
  await ctx.redis.del(`${ctx.key}:creation`);
}
export async function assertTip(sha: string) {
  const repo = required("GITHUB_REPOSITORY");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^[a-f0-9]{40}$/.test(sha)) throw Error("invalid_trusted_source");
  const res = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/develop`, { headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${required("GH_TOKEN")}` }, signal: AbortSignal.timeout(15000), redirect: "error" });
  if (!res.ok || (await res.json()).object?.sha !== sha) throw Error("stale_develop_sha");
}
export async function settle(ctx: Runtime, initial: ReleaseState) {
  let s = initial;
  for (let i = 0; i < 6; i++) {
    s = await ctx.reconcile(s);
    if (["verified", "rolled_back", "held"].includes(s.phase)) break;
    await sleep(5000);
  }
  console.log(JSON.stringify({ event: "release_reconciled", phase: s.phase, attempts: s.attempts, reason: s.reason }));
  return s;
}
export async function previousDeployment(ctx: Runtime): Promise<Deployment> {
  const id = await ctx.client.current();
  const d = await ctx.client.get(id);
  if (d.readyState !== "READY") throw Error("previous_not_ready");
  const metadata = await ctx.client.metadata(d.url).catch((e: unknown) => { if (e instanceof Error && e.message === "release_metadata_404") return null; throw e; });
  const previous = deploymentSchema.parse({ id, url: d.url, metadata });
  // 최초 도입 전 배포는 /api/release가 없다. 실제 현재 도메인 + 기존 화면을 두 번 확인한다.
  if (!(await ctx.smoke(previous))) throw Error("previous_unhealthy");
  await sleep(1000);
  if (!(await ctx.smoke(previous))) throw Error("previous_unstable");
  return previous;
}
