"use server";

import { program } from "@openpromoter/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { siteHost } from "@/lib/site";
import { requireAdmin } from "@/server/admin";
import { audit } from "@/server/audit";
import { safe } from "@/server/context";
import { db } from "@/server/db";

/**
 * Marks a program's website as proven without the DNS or meta tag check, for a founder you have
 * confirmed another way (an email from their domain, a call). Admins only, written to the audit log.
 */
export async function verifySiteAction(programId: string) {
  return safe(async () => {
    const admin = await requireAdmin();
    const [p] = await db().select().from(program).where(eq(program.id, programId));
    if (!p) throw new Error("Program not found");
    const host = siteHost(p.websiteUrl);
    if (!host) throw new Error("This program's website is not a valid domain");
    await db().update(program).set({ siteVerifiedHost: host }).where(eq(program.id, programId));
    await audit(
      p.workspaceId,
      { type: "user", id: admin.id },
      "program.site_verified_by_admin",
      {
        type: "program",
        id: programId,
      },
      { host },
    );
    revalidatePath(`/admin/w/${p.workspaceId}`);
    return true;
  }, "Website marked as verified");
}
