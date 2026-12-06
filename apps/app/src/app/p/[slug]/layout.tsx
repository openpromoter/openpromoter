import { member, program } from "@openpromoter/db";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { currentUser } from "@/server/context";
import { db } from "@/server/db";
import { siteVerified } from "@/server/site-verify";
import { BrandScope } from "./brand";

/** Verified, or a teammate previewing the page before it goes public. */
async function canSee(p: typeof program.$inferSelect) {
  if (siteVerified(p)) return true;
  const u = await currentUser().catch(() => null);
  if (!u) return false;
  const [m] = await db()
    .select({ id: member.userId })
    .from(member)
    .where(and(eq(member.workspaceId, p.workspaceId), eq(member.userId, u.id)));
  return !!m;
}

export default async function ProgramPublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [p] = await db().select().from(program).where(eq(program.slug, slug));
  // on Cloud a program's pages stay private until its owner proves the website is theirs
  if (!p || !(await canSee(p))) notFound();
  return (
    <BrandScope color={p.brand.color} className="min-h-dvh bg-canvas">
      {siteVerified(p) ? null : (
        <p className="border-b border-border bg-warning-soft px-4 py-2.5 text-center text-[13px] text-warning">
          Only your team can see this page. It goes public once you verify your website in Settings &gt;
          Portal &amp; domain.
        </p>
      )}
      {children}
    </BrandScope>
  );
}
