import type { Point, RoleId, SkillGroup, Skills } from "./plan";

type Label =
  | "profile" | "experience" | "skills" | "projects" | "academy" | "education" | "languages"
  | "badge" | "course" | "portfolio" | "download";

export interface CvCopy {
  readonly labels: Readonly<Record<Label, string>>;
  /** The dates of a job as hiring systems read them best: "Feb 2025 – Present". */
  readonly dates: (period: string) => string;
  /** How each job was done, beside its place and dates. */
  readonly terms: Readonly<Record<RoleId, string>>;
  /** Points without an entry read as they do on the site. */
  readonly points: Readonly<Partial<Record<Point, string>>>;
  readonly skills: Readonly<Partial<Record<SkillGroup, Skills>>>;
  /** Shown in bold where they first appear in a point, for a reader who only scans. */
  readonly strong: readonly string[];
  /** The month the degree was finished. */
  readonly graduated: string;
}
