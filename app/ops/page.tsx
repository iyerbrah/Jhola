import type { Metadata } from "next";
import { OpsBody } from "@/components/ops/OpsBody";
import { SiteFooter } from "@/components/SiteFooter";
import { SignHeadline, SiteHeader } from "@/components/SiteHeader";
import { Notice } from "@/components/ui";
import { loadOps, type Ops } from "@/lib/log/ops";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Ops",
  description: "How real shoppers' runs on Jhola went: from first message to a ready cart to an order, what an order cost, how long turns took, and why runs fell short.",
  robots: { index: false },
};

export default async function OpsPage() {
  let ops: Ops | null = null;
  let down = false;
  try {
    ops = await loadOps();
  } catch (err) {
    console.error("[ops] couldn't read the log:", err instanceof Error ? err.message : err);
    down = true;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader>
        <SignHeadline title="Ops">
          <p>Real shoppers on this site over the last 30 days (India time). Every number says what it&apos;s out of; nothing here is seeded or estimated.</p>
        </SignHeadline>
      </SiteHeader>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 sm:px-6">
        {down ? (
          <Notice tone="warn">The request log can&apos;t be reached right now, so there are no numbers to show. The site itself keeps working.</Notice>
        ) : !ops ? (
          <Notice>This copy of Jhola has no database, so it keeps no history to count. The live site does.</Notice>
        ) : ops.funnel.runs === 0 && ops.orders.n === 0 ? (
          <Notice>No runs in the last 30 days yet.</Notice>
        ) : (
          <OpsBody ops={ops} />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
