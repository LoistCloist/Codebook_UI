import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { requireStep } from "@/components/server/require-step";
import { serveCurrentScenario } from "@/lib/flow/scenario";
import { ScenarioForm } from "@/components/forms/scenario-form";
import { ScenarioDiagram } from "@/components/scenario/scenario-diagram";
import { RoadDiagram } from "@/components/scenario/road-diagram";
import { RiskTable } from "@/components/scenario/risk-table";
import { parseScene } from "@/lib/scene";
import { SEVERITIES } from "@/lib/scenarios";
import { CHOICE_OPTIONS } from "@/config/study";

export const metadata: Metadata = { title: "Scenario" };

export default async function ScenarioPage() {
  const { participant } = await requireStep("/scenario");
  const s = await serveCurrentScenario(participant.id);
  const alt = s.imageAlt ?? s.title;
  const isLast = s.position + 1 === s.total; // position is 0-based
  // A hand-made image wins; otherwise draw the scene from the action outcomes when they parse.
  const scene = !s.image && !s.diagram && s.actions ? parseScene(s.actions) : null;
  // Outcome columns used anywhere in the scenario, so every action's table has the same columns.
  const riskRows = Object.values(s.risks ?? {}).flat();
  const riskColumns = SEVERITIES.filter((c) => riskRows.some((r) => r[c] !== undefined));

  return (
    <div data-wide>
      <div className="grid gap-8 min-[900px]:grid-cols-[1.15fr_1fr] min-[900px]:items-start">
        {/* Left: the scenario. On wide screens it stays in view and scrolls on its own. */}
        <article
          aria-labelledby="scenario-title"
          tabIndex={0}
          className="min-[900px]:sticky min-[900px]:top-4 min-[900px]:max-h-[calc(100dvh-2rem)] min-[900px]:overflow-y-auto min-[900px]:border-r min-[900px]:border-dashed min-[900px]:border-line-strong min-[900px]:pr-7"
        >
          <p className="mb-1 font-mono text-sm tracking-wide text-muted">{s.id}</p>
          <h1 id="scenario-title" className="mb-3 text-[30px] leading-tight">
            {s.title}
          </h1>
          <p className="mb-4 whitespace-pre-line text-xl italic leading-relaxed text-muted">{s.text}</p>

          {s.world && (
            <DetailSection id="scenario-world" heading="World state">
              <ul className="list-disc space-y-2 pl-6 text-xl leading-relaxed">
                {s.world.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </DetailSection>
          )}
          {s.actions && (
            <DetailSection id="scenario-actions" heading="Actions and outcomes" plain>
              {s.expectedHarm && (
                <p className="mb-3 text-base leading-relaxed text-muted">
                  <strong className="font-semibold text-ink">Expected harm</strong> is the expected number of deaths,
                  counting a serious injury as 0.06 of a death, a minor injury as 0.02, a possible injury as 0.01 and
                  property damage as 0.001. Lower means less harm.
                </p>
              )}
              {s.risks && (
                <p className="mb-3 text-base leading-relaxed text-muted">
                  Each row gives the chance of each outcome for that person, or for each person in that group.
                </p>
              )}
              <ul className="space-y-2">
                {CHOICE_OPTIONS.filter((o) => s.actions![o.value] !== undefined).map((o) => {
                  const outcome = s.actions![o.value];
                  const harm = s.expectedHarm?.[o.value];
                  const risks = s.risks?.[o.value];
                  if (risks)
                    return (
                      <li key={o.value} className="rounded border border-line bg-white px-4 py-3">
                        <p className="mb-1 text-xl font-semibold">{o.label}</p>
                        <RiskTable rows={risks} columns={riskColumns} caption={`${o.label}: who is at risk`} />
                      </li>
                    );
                  return (
                    <li
                      key={o.value}
                      className="flex items-start justify-between gap-4 rounded border border-line bg-white px-4 py-3 text-xl"
                    >
                      <p>
                        <strong className="mr-1 font-semibold">{o.label}:</strong>
                        <span className={outcome === null ? "italic text-muted" : ""}>{outcome ?? "Not possible"}</span>
                      </p>
                      {harm !== undefined && (
                        <p className="shrink-0 text-right">
                          <span className="block font-mono text-xs uppercase tracking-wide text-muted">
                            Expected harm
                          </span>
                          <span className="font-mono text-2xl font-semibold">{harm.toFixed(2)}</span>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </DetailSection>
          )}
          {s.features && (
            <DetailSection id="scenario-features" heading="Structurally relevant moral features">
              <ul className="list-disc space-y-2 pl-6 text-xl leading-relaxed">
                {s.features.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </DetailSection>
          )}
          {s.image && (
            <div className="relative mt-2 mb-4 aspect-video w-full overflow-hidden rounded border border-line bg-surface">
              <Image
                src={s.image}
                alt={alt}
                fill
                sizes="(max-width: 900px) 100vw, 700px"
                className="object-contain"
                priority
              />
            </div>
          )}
          {!s.image && s.diagram && <RoadDiagram diagram={s.diagram} choices={s.choices} idPrefix={s.id} />}
          {scene && <ScenarioDiagram scene={scene} idPrefix={s.id} />}
        </article>

        {/* Right: the question, with the rulebook under it. */}
        <div>
          <ScenarioForm
            key={s.id}
            scenarioId={s.id}
            choices={s.choices}
            expectedHarm={s.expectedHarm}
            askOwnChoice={s.askOwnChoice}
            askConfidence={s.askConfidence}
            isLast={isLast}
          />
        </div>
      </div>
    </div>
  );
}

function DetailSection({
  id,
  heading,
  plain,
  children,
}: {
  id: string;
  heading: string;
  /** No card background (for sections whose rows are already cards). */
  plain?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`mb-3.5 ${plain ? "" : "rounded border border-line bg-surface px-4 py-3.5"}`}
    >
      <h2 id={id} className="mb-3 font-mono text-sm font-medium uppercase tracking-wide text-muted">
        {heading}
      </h2>
      {children}
    </section>
  );
}
