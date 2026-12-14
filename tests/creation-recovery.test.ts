import { describe, expect, it } from "vitest";
import { retireCreation, type Runtime } from "@/scripts/rag/runtime";
const intent = { intent: "ac5c88a6-dc79-4bde-81c0-000000000001", expected: { version: 1 as const, gitSha: "a".repeat(40), corpusHash: "c".repeat(64), goldHash: "d".repeat(64), searchConfigHash: "e".repeat(64) }, previous: { id: "dpl_old", url: "old.vercel.app", metadata: null }, startedAt: 1, deploymentId: "dpl_new" };
describe("known creation failure recovery", () => {
  function ctx() {
    const events: string[] = [];
    const value = { key: "test", load: async () => null, client: { current: async () => "dpl_old", get: async () => ({}) }, redis: { set: async () => { events.push("archived"); }, del: async () => { events.push("deleted"); } } };
    return { value, events, asRuntime: () => value as unknown as Runtime };
  }
  it("archives an unpromoted known candidate before allowing the next creation", async () => {
    const x = ctx(); await retireCreation(x.asRuntime(), intent, "build_failed");
    expect(x.events).toEqual(["archived", "deleted"]);
  });
  it("preserves unknown creation and alias changes", async () => {
    const x = ctx();
    await expect(retireCreation(x.asRuntime(), { ...intent, deploymentId: undefined }, "failed")).rejects.toThrow("unknown");
    x.value.client.current = async () => "dpl_new";
    await expect(retireCreation(x.asRuntime(), intent, "failed")).rejects.toThrow("may_be_promoted");
    expect(x.events).toEqual([]);
  });
  it("never deletes an intent if its failure record cannot be stored", async () => {
    const x = ctx(); x.value.redis.set = async () => { throw Error("storage"); };
    await expect(retireCreation(x.asRuntime(), intent, "failed")).rejects.toThrow("storage");
    expect(x.events).toEqual([]);
  });
});
