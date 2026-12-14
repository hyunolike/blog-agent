import { runtime, settle } from "./runtime";
runtime(async ctx => {
  const state = await ctx.load();
  if (!state) throw Error("no_release_state");
  const result = await settle(ctx, state);
  if (!["verified", "rolled_back"].includes(result.phase)) throw Error("release_unresolved");
}).catch(() => { console.error("release reconciliation incomplete; existing state retained"); process.exitCode = 1; });
