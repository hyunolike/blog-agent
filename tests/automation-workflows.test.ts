import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
describe("automation boundaries", () => {
  it("denies outbound model/network requests in offline evaluation", () => {
    const output = execFileSync(process.execPath, ["--require", "./scripts/rag/offline.cjs", "-e", "for(const f of [()=>fetch('https://example.com'),()=>require('net').connect(443,'example.com'),()=>require('https').get('https://example.com')]){try{f();process.exit(2)}catch(e){if(!e.message.includes('network disabled'))throw e}}process.stdout.write('blocked')"], { encoding: "utf8" });
    expect(output).toBe("blocked");
  });
  it("uses one production writer group and prevents Git deployment bypass", () => {
    for (const name of ["ingest", "rag-publish", "rag-reconcile"]) {
      const yaml = readFileSync(`.github/workflows/${name}.yml`, "utf8");
      expect(yaml).toContain("group: blog-agent-production-publish");
      expect(yaml).toContain("cancel-in-progress: false");
      expect(yaml).toContain("RAG_AUTOMATION_ENABLED");
      expect(yaml).not.toContain("continue-on-error");
    }
    expect(JSON.parse(readFileSync("vercel.json", "utf8")).git.deploymentEnabled).toBe(false);
  });
  it("does not export feedback to public gold or commits", () => {
    const yaml = readFileSync(".github/workflows/feedback.yml", "utf8");
    expect(yaml).toContain("contents: read");
    expect(yaml).toContain("npm run feedback:auto");
    expect(yaml).not.toMatch(/git (push|commit)|eval:retrieval|READONLY_TOKEN/);
  });
});
