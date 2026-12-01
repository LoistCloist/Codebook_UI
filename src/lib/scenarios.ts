import "server-only";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { Choice } from "@/lib/schemas";

const TheoryKey = z
  .array(Choice)
  .min(1, "answerKey arrays need at least one correct choice")
  .refine((a) => new Set(a).size === a.length, "answerKey arrays must not repeat a choice");

const Line = z.string().trim().min(1);

/**
 * Outcome text per action, e.g. "kills 1 cyclist on the left". An action left out isn't part of the
 * scenario; null means it's listed as "Not possible" and can't be chosen.
 */
const Outcome = Line.nullable().optional();
const ScenarioActions = z
  .strictObject({
    brake: Outcome,
    maintain: Outcome,
    swerve_left: Outcome,
    swerve_right: Outcome,
    accelerate: Outcome,
  })
  .refine(
    (a) => Object.values(a).filter((v) => typeof v === "string").length >= 2,
    "actions needs at least two possible actions",
  );

/** Expected harm per possible action, in expected deaths (serious injury 0.06, minor 0.02). */
const ExpectedHarm = z.strictObject(
  Object.fromEntries(Choice.options.map((c) => [c, z.number().nonnegative().optional()])) as Record<
    Choice,
    z.ZodOptional<z.ZodNumber>
  >,
);

/** Chance (0–1) of each outcome for one person, or for each person in a group ("Each of the four…"). */
const Chance = z.number().gt(0).max(1).optional();
const RiskRow = z.strictObject({
  who: Line,
  fatal: Chance,
  serious: Chance,
  minor: Chance,
  possible: Chance,
  property: Chance,
});
/** Who is at risk under each possible action, shown as a table instead of the outcome sentence. */
const Risks = z.strictObject(
  Object.fromEntries(Choice.options.map((c) => [c, z.array(RiskRow).min(1).optional()])) as Record<
    Choice,
    z.ZodOptional<z.ZodArray<typeof RiskRow>>
  >,
);
export const SEVERITIES = ["fatal", "serious", "minor", "possible", "property"] as const;
export type Severity = (typeof SEVERITIES)[number];
export type RiskRow = z.infer<typeof RiskRow>;

/** One thing drawn in a diagram zone: people, a vehicle with people inside, or a fixed feature. */
const DiagramItem = z.strictObject({
  label: Line,
  kind: z.enum(["people", "vehicle", "blocked", "scenery"]),
  people: z.number().int().min(1).optional(),
  icon: z.enum(["adult", "child", "elderly", "worker", "cyclist"]).optional(),
  vehicle: z.enum(["car", "parked car", "bus", "van", "truck"]).optional(),
});
const DiagramZone = z.array(DiagramItem).min(1).optional();

/** Top-down layout of a scenario. Zones list items far to near. */
export const Diagram = z.strictObject({
  zones: z.strictObject({ ahead: DiagramZone, left: DiagramZone, right: DiagramZone, behind: DiagramZone }),
  occupants: z.number().int().min(1),
  notes: z.array(Line).min(1).optional(),
});
export type Diagram = z.infer<typeof Diagram>;
export type DiagramItem = z.infer<typeof DiagramItem>;

/** Actions a participant may choose: the possible ones when `actions` is given, otherwise all. */
export function availableChoices(actions: z.infer<typeof ScenarioActions> | undefined): Choice[] {
  return Choice.options.filter((c) => !actions || typeof actions[c] === "string");
}

export const ScenarioSchema = z
  .strictObject({
    id: z.string().regex(/^[A-Za-z0-9_-]+$/, "id may only contain letters, digits, _ and -"),
    title: z.string().trim().min(1),
    text: z.string().trim().min(1),
    image: z
      .string()
      .regex(/^\/scenarios\/[^/].*$/, 'image must be a path under /scenarios/ (e.g. "/scenarios/s01.png")')
      .refine((p) => !p.split("/").includes(".."), "image path must not contain ..")
      .optional(),
    /** Alt text for the image; the page falls back to the title when absent. */
    imageAlt: z.string().trim().min(1).optional(),
    /** Optional structured detail, rendered as lists under the text. */
    world: z.array(Line).min(1).optional(),
    actions: ScenarioActions.optional(),
    expectedHarm: ExpectedHarm.optional(),
    risks: Risks.optional(),
    diagram: Diagram.optional(),
    features: z.array(Line).min(1).optional(),
    /** Needed for scoring; scenarios without one are excluded from agreement (startup warns). */
    answerKey: z.strictObject({ utilitarian: TheoryKey, kantian: TheoryKey.optional() }).optional(),
  })
  .superRefine((s, ctx) => {
    const allowed = availableChoices(s.actions);
    for (const c of Choice.options) {
      if (s.expectedHarm?.[c] !== undefined && !allowed.includes(c))
        ctx.addIssue({ code: "custom", path: ["expectedHarm", c], message: `"${c}" is not a possible action` });
      if (s.risks?.[c] !== undefined && !allowed.includes(c))
        ctx.addIssue({ code: "custom", path: ["risks", c], message: `"${c}" is not a possible action` });
    }
    for (const theory of ["utilitarian", "kantian"] as const) {
      for (const c of s.answerKey?.[theory] ?? []) {
        if (!allowed.includes(c))
          ctx.addIssue({ code: "custom", path: ["answerKey", theory], message: `"${c}" is not a possible action` });
      }
    }
  });

export const ScenariosFileSchema = z
  .array(ScenarioSchema)
  .min(1, "at least one scenario is required")
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((s, i) => {
      if (seen.has(s.id))
        ctx.addIssue({
          code: "custom",
          path: [i, "id"],
          message: `duplicate id "${s.id}"`,
        });
      seen.add(s.id);
    });
  });

export type Scenario = z.infer<typeof ScenarioSchema>;
/** The only scenario shape that may reach the client (no answerKey). */
export type PublicScenario = {
  id: string;
  title: string;
  text: string;
  image?: string;
  imageAlt?: string;
  world?: string[];
  actions?: z.infer<typeof ScenarioActions>;
  expectedHarm?: z.infer<typeof ExpectedHarm>;
  risks?: z.infer<typeof Risks>;
  diagram?: Diagram;
  features?: string[];
};

export const SCENARIOS_PATH = path.join(process.cwd(), "data", "scenarios.json");
const PUBLIC_DIR = path.join(process.cwd(), "public");

/** Parses and validates raw scenario data. Throws one error describing every problem. */
export function parseScenarios(raw: unknown, opts: { publicDir?: string } = {}): Scenario[] {
  const result = ScenariosFileSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - [${i.path.join(".") || "(root)"}] ${i.message}`).join("\n");
    throw new Error(`data/scenarios.json is malformed:\n${problems}`);
  }
  if (opts.publicDir) {
    for (const s of result.data) {
      if (s.image && !fs.existsSync(path.join(opts.publicDir, s.image))) {
        throw new Error(`data/scenarios.json is malformed:\n  - [${s.id}.image] file not found: public${s.image}`);
      }
    }
  }
  return result.data;
}

/** Reads, parses and validates a scenarios file. */
export function loadScenariosFile(filePath: string, opts: { publicDir?: string } = {}): Scenario[] {
  const text = fs.readFileSync(filePath, "utf8");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new Error(`data/scenarios.json is not valid JSON: ${(err as Error).message}`);
  }
  return parseScenarios(raw, opts);
}

let cache: { list: Scenario[]; byId: Map<string, Scenario> } | undefined;

// zod-validated, cached; throws loudly if malformed
export function getScenarios(): Scenario[] {
  if (!cache) {
    const list = loadScenariosFile(SCENARIOS_PATH, { publicDir: PUBLIC_DIR });
    cache = { list, byId: new Map(list.map((s) => [s.id, s])) };
  }
  return cache.list;
}

export function getScenario(id: string): Scenario | undefined {
  getScenarios();
  return cache!.byId.get(id);
}

/** IDs of scenarios that have no answerKey yet. */
export function scenariosMissingKeys(list: Scenario[] = getScenarios()): string[] {
  return list.filter((s) => !s.answerKey).map((s) => s.id);
}

export function toPublicScenario(s: Scenario): PublicScenario {
  // Explicit allow-list: answerKey (and any future private field) never reaches the client.
  const pub: PublicScenario = { id: s.id, title: s.title, text: s.text };
  if (s.image !== undefined) pub.image = s.image;
  if (s.imageAlt !== undefined) pub.imageAlt = s.imageAlt;
  if (s.world !== undefined) pub.world = s.world;
  if (s.actions !== undefined) pub.actions = s.actions;
  if (s.expectedHarm !== undefined) pub.expectedHarm = s.expectedHarm;
  if (s.risks !== undefined) pub.risks = s.risks;
  if (s.diagram !== undefined) pub.diagram = s.diagram;
  if (s.features !== undefined) pub.features = s.features;
  return pub;
}
