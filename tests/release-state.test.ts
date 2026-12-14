import { describe, expect, it } from "vitest";
import { reconcileRelease, type ReleaseState } from "@/lib/release-state";
const state = (): ReleaseState => ({ version: 1, phase: "promotion_pending", candidate: { id: "new", url: "new.vercel.app", metadata: { version: 1, gitSha: "a".repeat(40), corpusHash: "c", goldHash: "g", searchConfigHash: "s" } }, previous: { id: "old", url: "old.vercel.app", metadata: null }, attempts: 0, consecutive: 0, rollbackAttempted: false, createdAt: 1 });
describe("durable release reconciliation", () => {
  it("recovers an accepted promotion after the original runner died", async () => {
    const s = state(); const saved: ReleaseState[] = [];
    const deps = { current: async () => "new", smoke: async () => true, save: async (x: ReleaseState) => { saved.push(structuredClone(x)); }, rollback: async () => { throw Error("unexpected"); } };
    expect((await reconcileRelease(s, deps)).phase).toBe("verifying");
    expect((await reconcileRelease(saved.at(-1)!, deps)).phase).toBe("verified");
  });
  it("persists rollback attempt before mutation and never retries unknown mutation", async () => {
    const s = state(); s.phase = "verifying"; s.attempts = 2;
    let persisted = false; let calls = 0;
    const deps = { current: async () => "new", smoke: async (d: { id: string }) => d.id === "old", save: async (x: ReleaseState) => { if (x.rollbackAttempted) persisted = true; }, rollback: async () => { expect(persisted).toBe(true); calls++; throw Error("timeout"); } };
    const result = await reconcileRelease(s, deps);
    expect(result.phase).toBe("rollback_pending");
    await reconcileRelease(result, deps);
    expect(calls).toBe(1);
  });
  it("does not mutate traffic if state persistence fails", async () => {
    const s = state(); s.attempts = 2; let calls = 0;
    await expect(reconcileRelease(s, { current: async () => "new", smoke: async (d) => d.id === "old", save: async () => { throw Error("storage"); }, rollback: async () => { calls++; } })).rejects.toThrow("storage");
    expect(calls).toBe(0);
  });
  it("holds foreign alias and never calls rollback for another deployment", async () => {
    let calls = 0;
    const x = await reconcileRelease(state(), { current: async () => "foreign", smoke: async () => true, save: async () => {}, rollback: async () => { calls++; } });
    expect(x.phase).toBe("held"); expect(calls).toBe(0);
  });
  it("continues observing an unavailable rollback target and recovers when it returns", async () => {
    let previousHealthy = false; let calls = 0;
    const s = state(); s.phase = "verifying"; s.attempts = 2;
    const deps = { current: async () => "new", smoke: async (d: { id: string }) => d.id === "old" && previousHealthy, save: async () => {}, rollback: async () => { calls++; } };
    const waiting = await reconcileRelease(s, deps);
    expect(waiting.phase).toBe("verifying"); expect(calls).toBe(0);
    previousHealthy = true;
    expect((await reconcileRelease(waiting, deps)).phase).toBe("rollback_pending");
    expect(calls).toBe(1);
  });
  it("requires consecutive successes and rolls back mixed results", async () => {
    for (const sequence of [[true, false, true], [false, true, false], [false, false]]) {
      let i = 0; let calls = 0; let s = state();
      const deps = { current: async () => "new", smoke: async (d: { id: string }) => d.id === "old" || sequence[i++]!, save: async () => {}, rollback: async () => { calls++; } };
      for (let n = 0; n < sequence.length; n++) s = await reconcileRelease(s, deps);
      expect(s.phase).toBe("rollback_pending"); expect(calls).toBe(1);
    }
  });
});
