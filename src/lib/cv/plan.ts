/** How the CV is arranged. No facts here, only their order. */
import type { projects, roles } from "@/lib/content";

export type RoleId = (typeof roles)[number]["id"];
type ProjectId = (typeof projects)[number]["id"];

/** A name for each highlight of a job in lib/i18n, in the order they stand there. */
export const NAMES = {
  zain: ["migration", "features", "cache", "pipeline", "assistant", "identity", "wallet", "knowledge", "releases"],
  ffc: ["products", "loans", "logs", "banking", "middleware", "portals"],
  earthlink: ["automations", "tools", "sprints"],
  pure: ["scraping", "sign-in", "databases", "mentoring", "delivery"],
} as const satisfies Record<RoleId, readonly string[]>;

export type Point = (typeof NAMES)[RoleId][number];
export type SkillGroup = "languages" | "backend" | "data" | "infrastructure" | "ai" | "frontend" | "domain" | "own";

export interface Skills {
  readonly label: string;
  readonly items: readonly string[];
}

export interface Plan {
  /** The points to open with. The others follow in the general order. */
  readonly first: readonly Point[];
  readonly skills: readonly SkillGroup[];
  readonly projects: readonly ProjectId[];
  /** In place of the general headline and profile. */
  readonly headline?: string;
  readonly profile?: string;
  /** One line under the contact details. */
  readonly note?: string;
  /** Points said in this version's own words, with the same figures. */
  readonly points?: Readonly<Partial<Record<Point, string>>>;
  /** false leaves out the short courses. */
  readonly courses?: boolean;
  /** The skills shown for the group "own". */
  readonly own?: Skills;
}

/** Strongest results first. */
const GENERAL: readonly Point[] = [
  "migration", "pipeline", "cache", "assistant", "releases", "features", "knowledge", "identity", "wallet",
  "products", "loans", "banking", "logs", "portals", "middleware",
  "tools", "automations", "sprints",
  "scraping", "databases", "sign-in", "mentoring", "delivery",
];

export const GENERAL_PLAN: Plan = {
  first: [],
  skills: ["languages", "backend", "data", "infrastructure", "ai", "frontend", "domain"],
  projects: ["dev-factory", "shamash"],
};

/** The points of one job, in the order of a plan. */
export function pointsOf(role: RoleId, plan: Plan): readonly Point[] {
  const own: readonly Point[] = NAMES[role];
  return [...new Set([...plan.first, ...GENERAL])].filter((point) => own.includes(point));
}
