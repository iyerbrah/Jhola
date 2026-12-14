import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SignHeadline, SiteHeader } from "@/components/SiteHeader";
import { button } from "@/components/ui";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader>
        <SignHeadline title={COPY.notFoundTitle}>
          <p>{COPY.notFoundBody}</p>
        </SignHeadline>
      </SiteHeader>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 sm:px-6">
        <Link href="/" className={button("primary", "inline-block px-5 py-3")}>
          {COPY.cta}
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
