import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { digest, type Baseline } from "./rag-gate";
import { searchConfigHash } from "./release-metadata";

/** 데이터 이외의 실행 코드/의존성/워크플로는 이번에 검증한 설치본으로 고정한다. */
export function codeFingerprint(root = process.cwd()): string {
  const files: string[] = [];
  function walk(dir: string) {
    if (!existsSync(join(root, dir)) || dir === "eval/results" || dir === "eval/manifests") return;
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isSymbolicLink()) throw Error("policy_symlink");
      if (e.isDirectory()) walk(p);
      else if (/\.(?:ts|tsx|js|cjs|mjs|json|yml|yaml)$/.test(e.name) && !p.startsWith("eval/manifests/")) files.push(p);
    }
  }
  for (const dir of ["app", "components", "lib", "ingest", "public", "scripts", "eval", ".github"]) walk(dir);
  files.push("package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "vercel.json");
  return digest(files.sort().map(p => `${relative(root, join(root, p))}\n${readFileSync(join(root, p), "utf8")}`).join("\n"));
}
export function gateKind(baseline: Baseline) {
  return baseline.searchConfigHash === searchConfigHash() && baseline.codeHash === codeFingerprint() ? "content" : "backend";
}
