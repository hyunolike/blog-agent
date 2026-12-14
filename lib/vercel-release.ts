import { z } from "zod";
import type { Deployment } from "./release-state";
import type { ReleaseMetadata } from "./release-metadata";

export const metadataSchema = z.object({ version: z.literal(1), gitSha: z.string().regex(/^[a-f0-9]{40}$/), corpusHash: z.string().regex(/^[a-f0-9]{64}$/), goldHash: z.string().regex(/^[a-f0-9]{64}$/), searchConfigHash: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export type VercelConfig = { token: string; project: string; team: string; repoId: string; domain: string; bypass?: string };
type DeploymentInfo = { id: string; url: string; projectId?: string; target?: string; readyState?: string; meta?: Record<string, string>; gitSource?: { sha?: string } };
export class VercelRelease {
  constructor(readonly config: VercelConfig, private request: typeof fetch = fetch) {
    for (const k of [config.project, config.team, config.repoId]) if (!/^[\w-]+$/.test(k)) throw Error("invalid_vercel_config");
    if (!/^[a-z0-9.-]+$/.test(config.domain)) throw Error("invalid_production_domain");
  }
  private async api(path: string, body?: unknown, method = body === undefined ? "GET" : "POST") {
    const res = await this.request(`https://api.vercel.com${path}${path.includes("?") ? "&" : "?"}teamId=${this.config.team}`, { method, headers: { Authorization: `Bearer ${this.config.token}`, "Content-Type": "application/json" }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw Error(`vercel_api_${res.status}`);
    const text = await res.text(); return text ? JSON.parse(text) : {};
  }
  async current(): Promise<string> {
    const alias = await this.api(`/v4/aliases/${this.config.domain}`);
    if (alias.projectId !== this.config.project) throw Error("alias_project");
    if (typeof alias.deploymentId !== "string") throw Error("alias_missing");
    return alias.deploymentId;
  }
  async stagePolicy() {
    // promotion이 프로젝트의 auto-assign 설정을 되돌릴 수 있으므로 매번 다시 적용한다.
    await this.api(`/v9/projects/${this.config.project}`, { autoAssignCustomDomains: false }, "PATCH");
    const p = await this.api(`/v9/projects/${this.config.project}`);
    if (p.autoAssignCustomDomains !== false) throw Error("staging_policy_unknown");
  }
  async create(sha: string, intent: string): Promise<DeploymentInfo> {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw Error("invalid_sha");
    return this.api("/v13/deployments", { name: "blog-agent", project: this.config.project, target: "production", autoAssignCustomDomains: false, gitSource: { type: "github", repoId: this.config.repoId, ref: "develop", sha }, meta: { ragIntent: intent } });
  }
  async findIntent(intent: string, since: number): Promise<DeploymentInfo | null> {
    let until: number | undefined;
    const matches: DeploymentInfo[] = [];
    for (let page = 0; page < 20; page++) {
      const r = await this.api(`/v6/deployments?projectId=${this.config.project}&limit=100${until ? `&until=${until}` : ""}`);
      for (const d of r.deployments ?? []) if (d.meta?.ragIntent === intent) matches.push({ ...d, id: d.uid ?? d.id });
      const next = r.pagination?.next;
      if (!next || next < since) break;
      until = next;
    }
    if (matches.length > 1) throw Error("ambiguous_creation");
    return matches[0] ?? null;
  }
  async get(id: string): Promise<DeploymentInfo> {
    if (!/^dpl_[\w-]+$/.test(id)) throw Error("invalid_deployment_id");
    const d = await this.api(`/v13/deployments/${id}`);
    if (d.projectId !== this.config.project || d.target !== "production") throw Error("deployment_project_or_target");
    return d;
  }
  async promote(id: string) { await this.get(id); await this.api(`/v10/projects/${this.config.project}/promote/${id}`, {}); }
  async rollback(id: string) { await this.get(id); await this.api(`/v9/projects/${this.config.project}/rollback/${id}`, {}); }
  private async page(host: string, path: string) {
    if (host !== this.config.domain && !/^[a-z0-9-]+\.vercel\.app$/.test(host)) throw Error("unsafe_smoke_host");
    return this.request(`https://${host}${path}`, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000), headers: this.config.bypass ? { "x-vercel-protection-bypass": this.config.bypass } : {} });
  }
  async metadata(host: string): Promise<ReleaseMetadata> {
    const res = await this.page(host, "/api/release");
    if (!res.ok) throw Error(`release_metadata_${res.status}`);
    return metadataSchema.parse(await res.json());
  }
  async smoke(d: Deployment, host = d.url): Promise<boolean> {
    try {
      const [metadata, embed, widget, admin] = await Promise.all([d.metadata ? this.metadata(host) : null, this.page(host, "/embed"), this.page(host, "/widget.js"), this.page(host, "/api/admin/reviews")]);
      if (d.metadata && JSON.stringify(metadata) !== JSON.stringify(d.metadata)) return false;
      if (!embed.ok || !embed.headers.get("content-type")?.includes("text/html") || !(await embed.text()).includes("<html")) return false;
      if (!widget.ok || !(await widget.text()).includes("script")) return false;
      // 관리자 설정이 없으면 404, 설정되어 있으면 비로그인 401이어야 한다.
      return admin.status === 401 || admin.status === 404;
    } catch { return false; }
  }
}
