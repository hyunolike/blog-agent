import { describe, expect, it } from "vitest";
import { releaseMetadata } from "@/lib/release-metadata";

describe("release metadata", () => {
  it("exposes only immutable fingerprints and no credentials", () => {
    const result = releaseMetadata({ VERCEL_GIT_COMMIT_SHA: "a".repeat(40), NVIDIA_API_KEY: "secret" });
    expect(result.gitSha).toBe("a".repeat(40));
    expect(result.corpusHash).toMatch(/^[a-f0-9]{64}$/);
    expect(result.searchConfigHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(result)).not.toContain("secret");
    expect(Object.keys(result).sort()).toEqual(["corpusHash", "gitSha", "goldHash", "searchConfigHash", "version"].sort());
  });
});
