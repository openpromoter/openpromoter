import { expect, it, vi } from "vitest";

const sent: string[] = [];
vi.mock("@/server/email", async (orig) => ({
  ...(await orig<typeof import("@/server/email")>()),
  sendNotice: async (_to: string, _subject: string, p: { paragraphs: string[] }) => {
    sent.push(p.paragraphs[0]!);
  },
}));

import { enqueue, runDueJobs } from "@/server/jobs";
import { registerJobs } from "@/server/worker";
import { addPartner, fixture } from "./helpers";

it("the approval email carries the link the program chose", async () => {
  registerJobs();
  for (const directLinks of [false, true]) {
    const { program: p } = await fixture({ directLinks });
    const pt = await addPartner(p.id, p.workspaceId, { code: "maya" });
    await enqueue("notify.partner_approved", { partnerId: pt.id });
    await runDueJobs();
  }
  expect(sent).toHaveLength(2);
  expect(sent[0]).toContain("/maya.");
  expect(sent[0]).not.toContain("?via=");
  expect(sent[1]).toContain("https://acme.test/?via=maya");
});
