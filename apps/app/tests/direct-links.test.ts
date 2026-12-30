import { program } from "@openpromoter/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { paramAttribute, snippets } from "@/lib/install";
import { snippet } from "@/lib/snippet";
import { db } from "@/server/db";
import { codeUrl, linkUrl, partnerUrl } from "@/server/ref-link";
import { fixture } from "./helpers";

describe("the link partners share", () => {
  it("is the short link until the founder turns direct links on", async () => {
    const { program: p } = await fixture();
    expect(p.directLinks).toBe(false);
    expect(partnerUrl(p, "maya", "mayax1")).toBe(linkUrl(p, "mayax1"));
    expect(partnerUrl(p, "maya")).toBe(codeUrl(p, "maya"));
  });

  it("is the founder's site with the partner's code once it is on", async () => {
    const { program: p } = await fixture({ directLinks: true });
    expect(partnerUrl(p, "maya", "mayax1")).toBe("https://acme.test/?via=maya");
    expect(partnerUrl(p, "maya")).toBe("https://acme.test/?via=maya");
  });

  it("uses the program's own parameter and keeps the website's path and query", async () => {
    const { program: p } = await fixture({ directLinks: true, referralParam: "ref" });
    const [q] = await db()
      .update(program)
      .set({ websiteUrl: "https://acme.test/en?plan=pro" })
      .where(eq(program.id, p.id))
      .returning();
    expect(partnerUrl(q!, "maya")).toBe("https://acme.test/en?plan=pro&ref=maya");
  });
});

describe("the script tag", () => {
  const tag = (param: string) => snippets("https://app.test", "acme", "prg_1", param);

  it("names a link parameter op.js doesn't read by itself", () => {
    expect(tag("partner").script).toContain('data-program="acme" data-param="partner"></script>');
    expect(tag("partner").prompt).toContain('data-param="partner"');
  });

  it("stays plain for every parameter op.js always reads", () => {
    const js = snippet("https://app.test");
    for (const param of ["via", "ref", "fpr", "gspk", "aff"]) {
      expect(js).toContain(`params.get("${param}")`);
      expect(paramAttribute(param)).toBeNull();
      expect(tag(param).script).not.toContain("data-param");
    }
  });
});
