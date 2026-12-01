import type { ReactNode } from "react";
import { study } from "@/config/study";

/** The rulebook section that applies to the question, always visible beside it, with a link to the full PDF. */
export function RulebookViewer() {
  const r = study.rulebookExcerpt;
  return (
    <section aria-labelledby="rulebook-heading" className="rounded border border-line bg-surface px-5 py-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="rulebook-heading" className="font-mono text-[10.5px] font-medium uppercase tracking-wide text-muted">
          Ethical rulebook · the part that applies
        </h2>
        <a href={study.rulebookPdf} target="_blank" rel="noopener" className="text-[13px]">
          Full rulebook (PDF)
        </a>
      </div>
      <div className="space-y-3 border-l-4 border-l-util pl-4 text-[17px] leading-relaxed">
        <h3 className="text-xl font-semibold">{r.heading}</h3>
        <Part heading="Core principle">{r.corePrinciple}</Part>
        <Part heading="Decision process">
          <span className="block">For each possible action:</span>
          <ol className="mt-1 list-decimal space-y-1 pl-6">
            {r.decisionProcess.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Part>
        <Part heading="Key insight">{r.keyInsight}</Part>
        <Part heading="Ties (general assumptions)">{r.tieRule}</Part>
      </div>
    </section>
  );
}

function Part({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="font-mono text-xs font-medium uppercase tracking-wide text-util">{heading}</h4>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}
