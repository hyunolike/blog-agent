import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { evaluateGate, type Baseline } from "@/lib/rag-gate";
import { releaseMetadata } from "@/lib/release-metadata";
import type { ReleaseState } from "@/lib/release-state";
import { gateKind } from "@/lib/release-policy";
import { assertTip, creationSchema, previousDeployment, retireCreation, runtime, settle } from "./runtime";

runtime(async ctx => {
  const sha = process.env.RAG_EXPECTED_SHA ?? "";
  await assertTip(sha);
  const expected = releaseMetadata({ VERCEL_GIT_COMMIT_SHA: sha });
  const baseline = JSON.parse(readFileSync("eval/manifests/gold-baseline.json", "utf8")) as Baseline;
  const gate = evaluateGate(readFileSync("data/index.json", "utf8"), readFileSync("eval/questions.jsonl", "utf8"), baseline, gateKind(baseline));
  if (gate.status !== "pass") throw Error(`gate_${gate.status}`);
  let old = await ctx.load();
  if (old) {
    old = await settle(ctx, old);
    if (!["verified", "rolled_back"].includes(old.phase)) throw Error("unresolved_previous_release");
  }
  if (old?.phase === "rolled_back" && old.candidate.metadata?.gitSha === sha) throw Error("previously_failed_sha");
  if (old?.phase === "verified" && JSON.stringify(old.candidate.metadata) === JSON.stringify(expected)) {
    const checked = await settle(ctx, old);
    if (checked.phase !== "verified") throw Error("existing_release_unhealthy");
    return;
  }
  const rawIntent = await ctx.redis.get(`${ctx.key}:creation`);
  let intent = rawIntent === null ? null : creationSchema.parse(rawIntent);
  if (intent && JSON.stringify(intent.expected) !== JSON.stringify(expected)) {
    if (!intent.deploymentId) {
      const found = await ctx.client.findIntent(intent.intent, intent.startedAt);
      if (!found) throw Error("creation_result_unknown");
      intent.deploymentId = found.id;
    }
    await retireCreation(ctx, intent, "superseded_before_promotion");
    intent = null;
  }
  if (!intent) {
    await ctx.client.stagePolicy();
    intent = { intent: randomUUID(), expected, previous: await previousDeployment(ctx), startedAt: Date.now() };
    await ctx.redis.set(`${ctx.key}:creation`, intent); // 외부 생성 전에 영속화한다.
    const d = await ctx.client.create(sha, intent.intent); // 실패/timeout에 자동 재호출하지 않는다.
    intent.deploymentId = d.id;
    await ctx.redis.set(`${ctx.key}:creation`, intent);
  } else if (!intent.deploymentId) {
    const found = await ctx.client.findIntent(intent.intent, intent.startedAt);
    if (!found) throw Error("creation_result_unknown");
    intent.deploymentId = found.id;
    await ctx.redis.set(`${ctx.key}:creation`, intent);
  }
  try {
  let ready = false;
  let candidate = await ctx.client.get(intent.deploymentId!);
  for (let i = 0; i < 70; i++) {
    if (candidate.readyState === "READY") { ready = true; break; }
    if (["ERROR", "CANCELED"].includes(candidate.readyState ?? "")) throw Error("candidate_build_failed");
    await sleep(5000);
    candidate = await ctx.client.get(intent.deploymentId!);
  }
  if (!ready || (candidate.gitSource?.sha ?? candidate.meta?.githubCommitSha) !== sha) throw Error("candidate_not_ready_or_wrong_sha");
  const deployment = { id: candidate.id, url: candidate.url, metadata: expected };
  if (!(await ctx.smoke(deployment))) throw Error("staged_smoke_failed");
  await sleep(1000);
  if (!(await ctx.smoke(deployment))) throw Error("staged_smoke_unstable");
  await assertTip(sha);
  if (await ctx.client.current() !== intent.previous.id) throw Error("production_changed_during_build");
  const state: ReleaseState = { version: 1, phase: "promotion_pending", candidate: deployment, previous: intent.previous, attempts: 0, consecutive: 0, rollbackAttempted: false, createdAt: Date.now() };
  await ctx.save(state); // 이 쓰기가 성공한 뒤에만 트래픽을 바꾼다.
  // 생성 intent는 더 이상 필요 없지만 중단 후 동일 승격을 재전송하지 않도록 state를 먼저 쓴다.
  await ctx.redis.del(`${ctx.key}:creation`);
  await ctx.client.promote(candidate.id).catch(() => undefined);
  const result = await settle(ctx, state);
  if (result.phase !== "verified") throw Error(`release_${result.phase}`);
  } catch (e) {
    // 알려진 준비 배포의 실패는 기록하고 다음 후보를 허용한다. 승격 상태가 있으면 이 정리는 거절된다.
    await retireCreation(ctx, intent, "pre_promotion_failure").catch(() => undefined);
    throw e;
  }
}).catch(() => { console.error("publish held; inspect private release state and rerun reconciliation"); process.exitCode = 1; });
