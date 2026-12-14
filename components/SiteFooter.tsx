import Link from "next/link";
import { COPY } from "@/lib/copy";
import { button } from "./ui";

export const REPO_URL = "https://github.com/iyerbrah/Jhola";
const AUTHOR_URL = "https://github.com/iyerbrah";

/** Shared footer: who built it, how it's built, where the code is, and the data credit. */
export function SiteFooter() {
  return (
    <footer className="mx-auto mt-20 w-full max-w-6xl px-4 text-sm text-ink-soft sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 border-t-2 border-line pt-8">
        <p className="text-base text-ink">
          Built by{" "}
          <a href={AUTHOR_URL} className="font-semibold underline decoration-rani decoration-2 underline-offset-4">
            Ram Iyer
          </a>
        </p>
        <nav aria-label="Project links" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/how-it-works" className={button("quiet")}>
            {COPY.nav.built}
          </Link>
          <Link href="/history" className={button("quiet")}>
            {COPY.nav.history}
          </Link>
          <Link href="/results" className={button("quiet")}>
            {COPY.nav.results}
          </Link>
          <a href={REPO_URL} className={button("quiet")}>
            Source on GitHub
          </a>
        </nav>
      </div>
      <p className="mt-4 max-w-3xl pb-8 leading-relaxed">
        A demo: no shop behind it, no orders placed, no payment taken. Product data: about 3,000 products from the Kaggle &quot;BigBasket Products&quot; dataset by
        Chinmay Shanbhag (CC0, public domain), plus about 1,000 hand-picked everyday products. Prices are a sample, not live prices.
      </p>
    </footer>
  );
}
