import { apiKey, program, workspace } from "@openpromoter/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sha256 } from "@/lib/crypto";
import { AccessError, requireWorkspace, SUSPENDED } from "@/server/access";
import { authenticate } from "@/server/api";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { siteVerified } from "@/server/site-verify";
import { fixture } from "./helpers";

const prev = env.HOSTED_MODE;
beforeAll(() => {
  (env as { HOSTED_MODE?: string }).HOSTED_MODE = "true";
});
afterAll(() => {
  (env as { HOSTED_MODE?: string }).HOSTED_MODE = prev;
});

describe("hide and suspend", () => {
  it("a hidden program is not public even with its website proven", async () => {
    const f = await fixture();
    expect(siteVerified(f.program)).toBe(true);
    await db().update(program).set({ hiddenAt: new Date() }).where(eq(program.id, f.program.id));
    const [p] = await db().select().from(program).where(eq(program.id, f.program.id));
    expect(siteVerified(p!)).toBe(false);
  });

  it("a suspended workspace loses the dashboard and its API keys, and gets them back on resume", async () => {
    const f = await fixture();
    const raw = `op_sk_${crypto.randomUUID()}`;
    await db()
      .insert(apiKey)
      .values({
        id: `key_${crypto.randomUUID()}`,
        workspaceId: f.ws.id,
        name: "k",
        prefix: raw.slice(0, 12),
        hash: sha256(raw),
        scopes: ["partners:read"],
      });
    const req = () => new Request("http://x", { headers: { authorization: `Bearer ${raw}` } });
    await expect(authenticate(req())).resolves.toMatchObject({ workspaceId: f.ws.id });
    await expect(requireWorkspace(f.user.id, f.ws.id)).resolves.toBeTruthy();

    await db().update(workspace).set({ suspendedAt: new Date() }).where(eq(workspace.id, f.ws.id));
    await expect(authenticate(req())).rejects.toMatchObject({ status: 403 });
    await expect(requireWorkspace(f.user.id, f.ws.id)).rejects.toThrow(SUSPENDED);
    await expect(requireWorkspace(f.user.id, f.ws.id)).rejects.toBeInstanceOf(AccessError);

    await db().update(workspace).set({ suspendedAt: null }).where(eq(workspace.id, f.ws.id));
    await expect(authenticate(req())).resolves.toBeTruthy();
  });
});
