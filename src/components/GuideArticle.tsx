import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Section } from "@/components/Section";
import { Button } from "@/components/ui/button";

/**
 * Shared shell for guide articles (Step 08): consistent article
 * typography in the Step 01 design system, a back link to the guides
 * index, and the standard closing call to action. Guide content is
 * practical and honest — no invented statistics, no testimonials.
 */
export function GuideArticle({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <>
      <Section className="py-12 sm:py-16">
        <article className="mx-auto max-w-3xl">
          <Link to="/guides" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <ArrowLeft className="h-4 w-4" /> All guides
          </Link>
          <h1 className="mt-5 text-[2.5rem] font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl">{title}</h1>
          <p className="mt-4 text-xl leading-relaxed text-muted-foreground">{intro}</p>
          {children}
        </article>
      </Section>
      <Section className="pt-0">
        <div className="mx-auto max-w-3xl rounded-xl bg-[#2665D6] px-6 py-12 text-center text-white sm:px-10">
          <h2 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">Your products deserve their own space.</h2>
          <p className="mx-auto mt-3 max-w-xl leading-relaxed text-white/85">
            Create your page free — add your products or dishes, share one link, and take orders on WhatsApp or at the counter.
          </p>
          <Button asChild size="lg" className="mt-7 min-h-[52px] bg-[#D2E823] text-[#1E2330] hover:bg-[#D2E823]/90">
            <Link to="/auth">Create your free page</Link>
          </Button>
        </div>
      </Section>
    </>
  );
}

export function GuideH2({ children }: { children: ReactNode }) {
  return <h2 className="mt-10 text-2xl font-extrabold tracking-[-0.03em]">{children}</h2>;
}

export function GuideP({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{children}</p>;
}

export function GuideList({ ordered, children }: { ordered?: boolean; children: ReactNode }) {
  const cls = "mt-4 space-y-2 pl-6 text-lg leading-relaxed text-muted-foreground";
  return ordered ? <ol className={`list-decimal ${cls}`}>{children}</ol> : <ul className={`list-disc ${cls}`}>{children}</ul>;
}

/** Simple comparison table for guides. Scrolls sideways on phones. */
export function GuideTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="mt-5 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[520px] border-collapse text-left text-base leading-relaxed">
        <thead>
          <tr className="bg-card">
            {head.map((h) => (
              <th key={h} scope="col" className="border-b border-border px-4 py-3 font-bold text-foreground">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-border last:border-b-0">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={cell} scope="row" className="px-4 py-3 font-semibold text-foreground">
                    {cell}
                  </th>
                ) : (
                  <td key={cell} className="px-4 py-3 text-muted-foreground">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** End-of-guide links: two related guides plus pricing. */
export function GuideRelated({ links }: { links: { to: string; label: string }[] }) {
  return (
    <>
      <GuideH2>Keep reading</GuideH2>
      <GuideList>
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="font-semibold text-primary underline underline-offset-2">
              {l.label}
            </Link>
          </li>
        ))}
        <li>
          <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
            izzy pricing — free to start
          </Link>
        </li>
      </GuideList>
    </>
  );
}
