import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { GroupView } from "@/components/group/GroupView";
import { defaultGroupStore, GROUP_ID } from "@/lib/group/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Add your wish to the jhola",
  description: "A friend is packing one jhola for everyone. Add what you'd like, in your own words.",
  robots: { index: false },
};

/** A group cart: a friend opens the host's link, sees the jhola, and adds a wish. */
export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!GROUP_ID.test(id)) notFound();
  const g = await defaultGroupStore()
    .load(id)
    .catch(() => null);
  if (!g) notFound();
  return (
    <div className="flex min-h-screen flex-col bg-wall text-ink">
      <SiteHeader />
      <GroupView id={id} initial={{ session: g.session, cart: g.cart, members: g.members, version: g.version }} />
      <div className="pb-40">
        <SiteFooter />
      </div>
    </div>
  );
}
