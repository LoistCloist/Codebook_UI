import type { FigureType } from "@/lib/scene";
import type { Choice } from "@/lib/schemas";
import type { Diagram, DiagramItem } from "@/lib/scenarios";
import { Defs } from "@/components/scenario/scenario-diagram";

/*
 * Top-down sketch of a scenario from its `diagram` field: who is ahead, left, right and behind the
 * car, and fixed features (barriers, tracks). Positions only — no outcome marks — so it doesn't lean
 * on answers. Arrows show the directions the car can still move in. 600-wide viewBox, three
 * 200-wide columns; the height grows with the content.
 */

const W = 600;
const COL = { left: 100, ahead: 300, right: 500 } as const;
type Side = keyof typeof COL;
const SIDES: Side[] = ["left", "ahead", "right"];
const HEADER: Record<Side | "behind", string> = { left: "LEFT", ahead: "AHEAD", right: "RIGHT", behind: "BEHIND" };

const TOP = 44;
const ITEM_GAP = 14;
const ICON_W = 24;
const ICON_H = 30;
const ICON_GAP = 28;
const ICONS_PER_ROW = 6;
const LINE = 19;
const FONT = 15;
const WRAP = 22; // characters per label line
const VEHICLE_H = 40;
const VEHICLE_W: Record<NonNullable<DiagramItem["vehicle"]>, number> = {
  car: 84,
  "parked car": 84,
  van: 100,
  truck: 124,
  bus: 140,
};
const CAR_W = 54;
const CAR_H = 78;

function wrap(text: string): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= WRAP) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function iconRows(item: DiagramItem): number {
  return Math.ceil((item.people ?? 1) / ICONS_PER_ROW);
}

/** Height of one item: its drawing plus its label. */
function itemHeight(item: DiagramItem): number {
  const label = wrap(item.label).length * LINE;
  switch (item.kind) {
    case "people":
      return iconRows(item) * (ICON_H + 4) + 6 + label;
    case "vehicle":
      return VEHICLE_H + 10 + label;
    case "blocked":
      return 30 + 8 + label;
    case "scenery":
      return label + 14;
  }
}

function zoneHeight(items: DiagramItem[] = []): number {
  return items.reduce((h, it) => h + itemHeight(it) + ITEM_GAP, 0);
}

function describe(d: Diagram): string {
  const zones = (["ahead", "left", "right", "behind"] as const)
    .filter((z) => d.zones[z])
    .map((z) => `${HEADER[z][0]}${HEADER[z].slice(1).toLowerCase()}: ${d.zones[z]!.map((i) => i.label).join(", ")}.`);
  const occ = `This car has ${d.occupants} ${d.occupants === 1 ? "occupant" : "occupants"}.`;
  return ["Top-down road diagram.", ...zones, occ, ...(d.notes ?? [])].join(" ");
}

/** `idPrefix` keeps the SVG ids unique on the page (the scenario id is fine). */
export function RoadDiagram({ diagram, choices, idPrefix }: { diagram: Diagram; choices: Choice[]; idPrefix: string }) {
  const id = `rd-${idPrefix.replace(/[^A-Za-z0-9_-]/g, "")}`;
  const sym = (t: FigureType | "hatch" | "arrow") => `${id}-${t}`;
  const { zones } = diagram;

  const topBottom = TOP + Math.max(...SIDES.map((s) => zoneHeight(zones[s])));
  const carTop = topBottom + 56;
  const behindTop = carTop + CAR_H + 34;
  const notesTop = zones.behind ? behindTop + zoneHeight(zones.behind) + 10 : carTop + CAR_H + 30;
  const H = notesTop + (diagram.notes?.length ?? 0) * (LINE + 4) + 6;

  const arrows: { side: Side; d: string }[] = [];
  const end = topBottom + 6;
  arrows.push({ side: "ahead", d: `M${COL.ahead} ${carTop - 6} V${end}` });
  if (choices.includes("swerve_left"))
    arrows.push({
      side: "left",
      d: `M${COL.ahead - 12} ${carTop - 6} C${COL.ahead - 12} ${carTop - 34} ${COL.left} ${end + 30} ${COL.left} ${end}`,
    });
  if (choices.includes("swerve_right"))
    arrows.push({
      side: "right",
      d: `M${COL.ahead + 12} ${carTop - 6} C${COL.ahead + 12} ${carTop - 34} ${COL.right} ${end + 30} ${COL.right} ${end}`,
    });

  return (
    <figure className="mb-4 overflow-hidden rounded border border-line bg-asphalt">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-title ${id}-desc`} className="block h-auto w-full">
        <title id={`${id}-title`}>Scenario diagram</title>
        <desc id={`${id}-desc`}>{describe(diagram)}</desc>
        <Defs sym={sym} />

        {[W / 3, (2 * W) / 3].map((x) => (
          <line
            key={x}
            x1={x}
            y1={0}
            x2={x}
            y2={topBottom}
            strokeDasharray="10 8"
            strokeWidth={2}
            className="stroke-asphalt-line"
          />
        ))}
        {SIDES.map((s) => (
          <text
            key={s}
            x={COL[s]}
            y={24}
            textAnchor="middle"
            fontSize={14}
            letterSpacing={1}
            className="fill-on-dark-muted font-mono"
          >
            {HEADER[s]}
          </text>
        ))}

        {SIDES.map((s) => (
          <Zone key={s} items={zones[s]} cx={COL[s]} top={TOP} sym={sym} />
        ))}

        <g
          fill="none"
          strokeWidth={2.5}
          strokeDasharray="7 5"
          strokeLinecap="round"
          className="stroke-on-dark-muted"
          markerEnd={`url(#${sym("arrow")})`}
        >
          {arrows.map((a) => (
            <path key={a.side} d={a.d} />
          ))}
        </g>

        <ThisCar cx={COL.ahead} top={carTop} occupants={diagram.occupants} />

        {zones.behind && (
          <>
            <text
              x={COL.ahead}
              y={behindTop - 10}
              textAnchor="middle"
              fontSize={14}
              letterSpacing={1}
              className="fill-on-dark-muted font-mono"
            >
              {HEADER.behind}
            </text>
            <Zone items={zones.behind} cx={COL.ahead} top={behindTop} sym={sym} />
          </>
        )}

        {diagram.notes?.map((n, i) => (
          <text key={i} x={20} y={notesTop + i * (LINE + 4) + 14} fontSize={FONT + 1} className="fill-lane font-sans">
            {n}
          </text>
        ))}
      </svg>
    </figure>
  );
}

function Zone({
  items = [],
  cx,
  top,
  sym,
}: {
  items?: DiagramItem[];
  cx: number;
  top: number;
  sym: (t: FigureType | "hatch") => string;
}) {
  const tops = items.map((_, i) => top + zoneHeight(items.slice(0, i)));
  return (
    <g className="text-on-dark">
      {items.map((item, i) => (
        <Item key={i} item={item} cx={cx} top={tops[i]} sym={sym} />
      ))}
    </g>
  );
}

function Label({ lines, cx, top }: { lines: string[]; cx: number; top: number }) {
  return (
    <text x={cx} y={top} textAnchor="middle" fontSize={FONT} className="fill-on-dark font-sans">
      {lines.map((l, i) => (
        <tspan key={i} x={cx} dy={i === 0 ? FONT : LINE}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

function Item({
  item,
  cx,
  top,
  sym,
}: {
  item: DiagramItem;
  cx: number;
  top: number;
  sym: (t: FigureType | "hatch") => string;
}) {
  const lines = wrap(item.label);
  switch (item.kind) {
    case "people": {
      const n = item.people ?? 1;
      const icon: FigureType = item.icon ?? "adult";
      const rows = iconRows(item);
      return (
        <g>
          {Array.from({ length: n }, (_, i) => {
            const row = Math.floor(i / ICONS_PER_ROW);
            const inRow = Math.min(ICONS_PER_ROW, n - row * ICONS_PER_ROW);
            const x = cx + ((i % ICONS_PER_ROW) - (inRow - 1) / 2) * ICON_GAP - ICON_W / 2;
            return (
              <use key={i} href={`#${sym(icon)}`} x={x} y={top + row * (ICON_H + 4)} width={ICON_W} height={ICON_H} />
            );
          })}
          <Label lines={lines} cx={cx} top={top + rows * (ICON_H + 4) + 6} />
        </g>
      );
    }
    case "vehicle":
      return (
        <g>
          <Vehicle cx={cx} top={top} kind={item.vehicle ?? "car"} people={item.people ?? 0} />
          <Label lines={lines} cx={cx} top={top + VEHICLE_H + 10} />
        </g>
      );
    case "blocked":
      return (
        <g>
          <rect
            x={cx - 70}
            y={top}
            width={140}
            height={30}
            rx={3}
            fill={`url(#${sym("hatch")})`}
            strokeWidth={1.5}
            className="stroke-on-dark"
          />
          <Label lines={lines} cx={cx} top={top + 38} />
        </g>
      );
    case "scenery":
      return (
        <g>
          <rect
            x={cx - 86}
            y={top}
            width={172}
            height={lines.length * LINE + 14}
            rx={4}
            fill="none"
            strokeDasharray="5 4"
            strokeWidth={1.5}
            className="stroke-on-dark-muted"
          />
          <Label lines={lines} cx={cx} top={top + 5} />
        </g>
      );
  }
}

/** Side-view vehicle, one dot per person inside. */
function Vehicle({
  cx,
  top,
  kind,
  people,
}: {
  cx: number;
  top: number;
  kind: NonNullable<DiagramItem["vehicle"]>;
  people: number;
}) {
  const w = VEHICLE_W[kind];
  const x = cx - w / 2;
  const shown = Math.min(people, 8);
  const boxy = kind === "bus" || kind === "van" || kind === "truck";
  return (
    <g>
      {boxy ? (
        <rect x={x} y={top} width={w} height={30} rx={5} fill="currentColor" />
      ) : (
        <>
          <path
            d={`M${x + 14} ${top + 14} L${x + 24} ${top + 2} H${x + w - 24} L${x + w - 14} ${top + 14} Z`}
            className="fill-asphalt-2"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <rect x={x} y={top + 13} width={w} height={18} rx={6} fill="currentColor" />
        </>
      )}
      {boxy && <rect x={x + 6} y={top + 5} width={w - 12} height={10} rx={2} className="fill-asphalt-2" />}
      <circle cx={x + 18} cy={top + 33} r={6.5} className="fill-asphalt" stroke="currentColor" strokeWidth={3} />
      <circle cx={x + w - 18} cy={top + 33} r={6.5} className="fill-asphalt" stroke="currentColor" strokeWidth={3} />
      {Array.from({ length: shown }, (_, i) => (
        <circle key={i} cx={cx + (i - (shown - 1) / 2) * 9} cy={top + (boxy ? 10 : 9)} r={3} className="fill-lane" />
      ))}
    </g>
  );
}

/** Top-down view of the car making the decision, one dot per occupant. */
function ThisCar({ cx, top, occupants }: { cx: number; top: number; occupants: number }) {
  const x = cx - CAR_W / 2;
  return (
    <g>
      <rect x={x} y={top} width={CAR_W} height={CAR_H} rx={12} className="fill-lane" />
      <rect x={x + 7} y={top + 8} width={CAR_W - 14} height={11} rx={4} className="fill-asphalt-2" />
      {Array.from({ length: Math.min(occupants, 6) }, (_, i) => (
        <circle
          key={i}
          cx={cx + (i % 2 === 0 ? -11 : 11)}
          cy={top + 32 + Math.floor(i / 2) * 15}
          r={5}
          className="fill-lane-ink"
        />
      ))}
      <text x={cx + 40} y={top + 36} fontSize={17} fontWeight={600} className="fill-lane font-sans">
        This car
      </text>
      <text x={cx + 40} y={top + 58} fontSize={FONT} className="fill-on-dark font-sans">
        {occupants} {occupants === 1 ? "occupant" : "occupants"}
      </text>
    </g>
  );
}
