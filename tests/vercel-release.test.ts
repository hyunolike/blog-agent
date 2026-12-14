import { describe, expect, it } from "vitest";
import { VercelRelease } from "@/lib/vercel-release";
const config = { token: "private", project: "prj_test", team: "team_test", repoId: "123", domain: "blog.vercel.app" };
describe("Vercel controlled deployment", () => {
  it("creates a production build without aliases and pins SHA", async () => {
    let body: Record<string, unknown> = {};
    const client = new VercelRelease(config, async (_url, init) => { body = JSON.parse(String(init?.body)); return Response.json({ id: "dpl_new", url: "new.vercel.app" }); });
    await client.create("a".repeat(40), "intent");
    expect(body.autoAssignCustomDomains).toBe(false);
    expect(body.target).toBe("production");
    expect(body.gitSource).toEqual({ type: "github", repoId: "123", ref: "develop", sha: "a".repeat(40) });
  });
  it("does not forward bypass credentials through redirects or foreign URLs", async () => {
    let called = false;
    const client = new VercelRelease({ ...config, bypass: "secret" }, async (_url, init) => { called = true; expect(init?.redirect).toBe("error"); return new Response("", { status: 302 }); });
    expect(await client.smoke({ id: "dpl_a", url: "evil.example/path", metadata: null })).toBe(false);
    expect(called).toBe(false);
    expect(await client.smoke({ id: "dpl_a", url: "valid.vercel.app", metadata: null })).toBe(false);
  });
  it("rejects aliases belonging to a different project", async () => {
    const client = new VercelRelease(config, async () => Response.json({ projectId: "other", deploymentId: "dpl_bad" }));
    await expect(client.current()).rejects.toThrow("alias_project");
  });
  it("rejects an exposed admin API even if public pages are healthy", async () => {
    for (const status of [200, 401, 404, 500]) {
      const client = new VercelRelease(config, async url => {
        if (String(url).endsWith("/embed")) return new Response("<html>", { headers: { "content-type": "text/html" } });
        if (String(url).endsWith("/widget.js")) return new Response("script");
        return new Response("", { status });
      });
      expect(await client.smoke({ id: "dpl_a", url: "valid.vercel.app", metadata: null })).toBe(status === 401 || status === 404);
    }
  });
});
