import { readFileSync } from "node:fs";
import { digest } from "./rag-gate";

// 소스와 배포 결과에서 같은 바이트를 읽는다. next.config.ts의 tracing 목록과 함께 관리한다.
export function searchConfigHash(): string {
  return digest([
    `lib/retrieval.ts\n${readFileSync("lib/retrieval.ts", "utf8")}`,
    `lib/tokenize.ts\n${readFileSync("lib/tokenize.ts", "utf8")}`,
    `lib/prompt.ts\n${readFileSync("lib/prompt.ts", "utf8")}`,
    `ingest/chunk.ts\n${readFileSync("ingest/chunk.ts", "utf8")}`,
    `ingest/extract.ts\n${readFileSync("ingest/extract.ts", "utf8")}`,
    `ingest/projects.ts\n${readFileSync("ingest/projects.ts", "utf8")}`,
    `lib/env.ts\n${readFileSync("lib/env.ts", "utf8")}`,
  ].join("\n"));
}
export function releaseMetadata(env: Record<string, string | undefined> = process.env) {
  return { version: 1 as const, gitSha: /^[a-f0-9]{40}$/.test(env.VERCEL_GIT_COMMIT_SHA ?? "") ? env.VERCEL_GIT_COMMIT_SHA! : "unknown", corpusHash: digest(readFileSync("data/index.json")), goldHash: digest(readFileSync("eval/questions.jsonl")), searchConfigHash: searchConfigHash() };
}
export type ReleaseMetadata = ReturnType<typeof releaseMetadata>;
