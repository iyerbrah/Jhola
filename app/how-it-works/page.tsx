import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL, SiteFooter } from "@/components/SiteFooter";
import { SignHeadline, SiteHeader } from "@/components/SiteHeader";
import { button, H2, Steps } from "@/components/ui";
import { Architecture } from "@/components/proof/Architecture";
import { EvalTable } from "@/components/proof/EvalTable";
import { Replay } from "@/components/proof/Replay";
import { catalog } from "@/lib/catalog";

export const dynamic = "force-static";
export const metadata: Metadata = {
  title: "How it's built",
  description:
    "How Jhola, an AI grocery agent, turns one sentence into a ready cart: a model plans, a deterministic solver in code picks every product and price, independent checks review the cart, and 123 code-scored chats measure every change.",
};

const SHOPPER = [
  {
    title: "Say it like you'd say it to your shopkeeper",
    body: "“Movie night for 10, ₹2,000, jaldi.” Type it or say it, in English, Hinglish or Hindi.",
  },
  {
    title: "Watch the jhola fill",
    body: "First what it understood, then the list, then the cart, line by line, each with why it's there.",
  },
  {
    title: "Change anything",
    body: "“Make it 6 people”, “no onions”, “cheaper”. Or tap: people, budget, swaps and quantities change in milliseconds.",
  },
];

const GUARANTEES = [
  {
    title: "The model never sets a price",
    body: "The agent writes intent: who it's for, the budget, the rules, and what's needed (“penne, 100 g a person”). A solver in plain TypeScript picks every product, pack and price from the catalogue.",
  },
  {
    title: "Rules are filters, not hopes",
    body: "A diet, an allergy or “no onions” removes products before anything is chosen, so it can't come back on a later turn. The budget is an exact knapsack over rupees.",
  },
  {
    title: "Checked by code, then acted on",
    body: "After every edit an independent checklist re-checks stock, amounts for the head count, budget, diet and duplicates. The agent reads the verdict and keeps going; finish is refused while a check fails unexplained.",
  },
  {
    title: "Safe by design",
    body: "There is no tool to order or pay. Catalogue text is fenced as data, and a listing with planted instructions is flagged and ignored. Phone numbers and emails are masked before anything is stored.",
  },
];

export default function HowItWorks() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader current="how">
        <SignHeadline title="The model reasons. Code guarantees.">
          <p>
            Tell Jhola the occasion and it packs a ready cart from {catalog.length.toLocaleString("en-IN")} grocery and household products: in stock, in budget, true to your rules. Here&apos;s
            how, and how well it works.
          </p>
          <Link href="/" className={button("secondary", "mt-6 inline-block px-5 py-3")}>
            Pack my jhola
          </Link>
        </SignHeadline>
      </SiteHeader>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-14 sm:px-6">
        <section aria-labelledby="shopper" className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
          <div>
            <h2 id="shopper" className={H2}>
              For the shopper
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-ink-soft">One message in, one cart out. Nothing is bought or charged: it&apos;s a demo.</p>
          </div>
          <Steps steps={SHOPPER} compact />
        </section>

        <section aria-labelledby="watch" className="mt-16">
          <h2 id="watch" className={H2}>
            Watch it work
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">A real run from the eval, replayed step by step: a Hinglish request in, a cart and a Hinglish reply out.</p>
          <Replay className="mt-6" />
        </section>

        <section aria-labelledby="arch" className="mt-16">
          <h2 id="arch" className={H2}>
            Under the hood
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
            One box calls a model. Everything that must never be wrong (stock, prices, packs, budgets, diets) is plain code with unit and property tests. Most turns take one or two model calls,
            because code ends a clean turn and writes the reply itself.
          </p>
          <div className="mt-8">
            <Architecture />
          </div>
        </section>

        <section aria-labelledby="code" className="mt-16 grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
          <div>
            <h2 id="code" className={H2}>
              What code guarantees
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-ink-soft">The parts that must never go wrong don&apos;t depend on the model getting them right.</p>
          </div>
          <Steps steps={GUARANTEES} numbered={false} />
        </section>

        <section aria-labelledby="measured" className="mt-16">
          <h2 id="measured" className={H2}>
            Measured, not guessed
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
            Scripted chats run against the real model and are scored by code: is the cart ready to order, does it cover the request, did it keep the budget and every rule, did an edit touch
            anything it wasn&apos;t asked to. No AI judge. Here is the latest full run, misses included.
          </p>
          <div className="mt-8">
            <EvalTable />
          </div>
        </section>

        <div className="mt-16 flex flex-wrap gap-3">
          <Link href="/" className={button("primary", "inline-block px-5 py-3")}>
            Pack my jhola
          </Link>
          <a href={`${REPO_URL}#readme`} className={button("quiet", "inline-block px-5 py-3")}>
            Read the code
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
