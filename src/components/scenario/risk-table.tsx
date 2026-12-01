import type { RiskRow, Severity } from "@/lib/scenarios";

const HEADINGS: Record<Severity, string> = {
  fatal: "Killed",
  serious: "Serious injury",
  minor: "Minor injury",
  possible: "Possible injury",
  property: "Property damage",
};

function percent(p: number): string {
  return `${Number((p * 100).toFixed(1))}%`;
}

/**
 * Who is at risk under one action and the chance of each outcome, one row per person or group.
 * `columns` is shared by every action in the scenario so the tables line up.
 */
export function RiskTable({ rows, columns, caption }: { rows: RiskRow[]; columns: Severity[]; caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-base">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-left font-mono text-xs uppercase tracking-wide text-muted">
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Who
            </th>
            {columns.map((c) => (
              <th key={c} scope="col" className="w-24 px-2 py-1.5 text-right font-medium">
                {HEADINGS[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal leading-snug">
                {r.who}
              </th>
              {columns.map((c) => (
                <td key={c} className="px-2 py-2 text-right font-mono tabular-nums">
                  {r[c] === undefined ? <span className="text-muted">–</span> : percent(r[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
