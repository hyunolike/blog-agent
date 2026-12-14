import type { ReleaseMetadata } from "./release-metadata";
export type Deployment = { id: string; url: string; metadata: ReleaseMetadata | null };
export type ReleaseState = {
  version: 1; phase: "promotion_pending" | "verifying" | "verified" | "rollback_pending" | "rolled_back" | "held";
  candidate: Deployment; previous: Deployment; attempts: number; consecutive: number; consecutiveFailures?: number; rollbackAttempted: boolean; createdAt: number; reason?: string;
};
export type ReleaseDeps = { current(): Promise<string>; smoke(d: Deployment): Promise<boolean>; save(s: ReleaseState): Promise<void>; rollback(id: string): Promise<void> };
/** 동일 publisher lock 아래 실행한다. 외부 mutation을 재시도하지 않고 alias를 재조회한다. */
export async function reconcileRelease(input: ReleaseState, deps: ReleaseDeps): Promise<ReleaseState> {
  const s = structuredClone(input);
  const finish = async () => { await deps.save(s); return s; };
  const actual = await deps.current();
  if (s.phase === "held" || s.phase === "rolled_back") return s;
  if (s.phase === "rollback_pending") {
    if (actual === s.previous.id && await deps.smoke(s.previous)) { s.phase = "rolled_back"; s.reason = "previous_restored"; }
    else if (actual !== s.candidate.id && actual !== s.previous.id) { s.phase = "held"; s.reason = "foreign_alias"; }
    return finish(); // 응답이 불명확해도 복구 요청을 다시 보내지 않는다.
  }
  if (actual !== s.candidate.id) {
    if (actual === s.previous.id && s.phase === "promotion_pending") return s;
    s.phase = "held"; s.reason = "foreign_alias"; return finish();
  }
  if (s.phase === "verified") {
    if (await deps.smoke(s.candidate)) return s;
    s.phase = "verifying"; s.attempts = 0; s.consecutive = 0; s.consecutiveFailures = 0;
  }
  s.phase = "verifying";
  if (s.reason !== "rollback_target_unhealthy") {
    // 예외는 unknown. 성공으로 계산하지 않으며 한정된 시도를 소비한다.
    const passed = await deps.smoke(s.candidate).catch(() => false);
    s.attempts++; s.consecutive = passed ? s.consecutive + 1 : 0;
    s.consecutiveFailures = passed ? 0 : (s.consecutiveFailures ?? 0) + 1;
    if (s.consecutive >= 2) { s.phase = "verified"; return finish(); }
    if (s.attempts < 3 && s.consecutiveFailures < 2) return finish();
  }
  if (!s.rollbackAttempted) {
    // 이전 배포가 사라졌거나 비정상이면 자동으로 다른 배포를 고르지 않는다.
    if (!(await deps.smoke(s.previous).catch(() => false))) { s.reason = "rollback_target_unhealthy"; return finish(); }
    s.phase = "rollback_pending"; s.rollbackAttempted = true;
    await deps.save(s);
    await deps.rollback(s.previous.id).catch(() => undefined);
  }
  return s;
}
