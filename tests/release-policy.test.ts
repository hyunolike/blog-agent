import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { codeFingerprint } from "@/lib/release-policy";
describe("content-only automatic release scope", () => {
  it("allows corpus changes but detects new code and dependency changes", () => {
    const root = mkdtempSync(join(tmpdir(), "rag-policy-"));
    try {
      for (const p of ["package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "vercel.json"]) writeFileSync(join(root, p), "initial");
      mkdirSync(join(root, "data")); mkdirSync(join(root, "app"));
      const baseline = codeFingerprint(root);
      writeFileSync(join(root, "data/index.json"), "changed corpus");
      expect(codeFingerprint(root)).toBe(baseline);
      writeFileSync(join(root, "app/new-route.ts"), "export const GET = 1");
      expect(codeFingerprint(root)).not.toBe(baseline);
      rmSync(join(root, "app/new-route.ts"));
      writeFileSync(join(root, "package-lock.json"), "new dependency");
      expect(codeFingerprint(root)).not.toBe(baseline);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
