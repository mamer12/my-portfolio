/**
 * The facts of the site that are the same in every language: addresses, dates, names of products, files.
 * The words are in lib/i18n. Components import from here and from there; they never hold copy of their own.
 */

import { articles } from "./articles";

export const site = {
  /** The name in Latin letters, for structured data. */
  name: "Mustafa Al-Mosuli",
  /** Latin transliteration used on the CV; kept for structured data. */
  altName: "Mustafa A'mer",
  arabicName: "مصطفى الموصلي",
  email: "mamer.ma1234@gmail.com",
  phone: "+964 781 094 0050",
  phoneHref: "+9647810940050",
  url: "https://mustafaa.xyz",
  resumeUrl: {
    en: "/assets/files/Mustafa-Al-Mosuli-CV.pdf",
    ar: "/assets/files/Mustafa-Al-Mosuli-CV-ar.pdf",
  },
  socials: {
    github: "https://github.com/mamer12",
    linkedin: "https://www.linkedin.com/in/mamerma1234/",
  },
} as const;

/* -------------------------------------------------------------------------
   Experience, newest first
   ---------------------------------------------------------------------- */

export const roles = [
  /** `landmark` is the Iraqi building shown beside the job. */
  { id: "zain", landmark: { name: "malwiya" }, stack: ["FastAPI", "PostgreSQL", "Redis", "Kafka", "Docker", "RHEL"] },
  { id: "ffc", landmark: { name: "ctesiphon" }, stack: ["FastAPI", "PostgreSQL", "Redis", "BPMN", "NestJS", "Docker"] },
  { id: "earthlink", landmark: { name: "hatra" }, stack: ["Python", "Node.js", "PostgreSQL"] },
  { id: "pure", landmark: { name: "mudhif" }, stack: ["AWS Lambda", "Node.js", "MongoDB", "PostgreSQL", "OAuth / JWT"] },
] as const;

/* -------------------------------------------------------------------------
   Personal projects
   ---------------------------------------------------------------------- */

export interface Project {
  readonly id: "dev-factory" | "shamash";
  readonly title: string;
  readonly stack: readonly string[];
  readonly image: string;
  /** A short silent recording, without file extension. */
  readonly video: string;
  readonly repo: string;
  /** An article about it on this site, in English. */
  readonly article?: string;
}

export const projects: readonly Project[] = [
  {
    id: "dev-factory",
    title: "Dev Factory",
    stack: ["TypeScript", "React", "Three.js", "Claude Agent SDK"],
    image: "/work/dev-factory.webp",
    video: "/work/dev-factory",
    repo: articles.devFactory.repo,
    article: articles.devFactory.path,
  },
  {
    id: "shamash",
    title: "Shamash",
    stack: ["Kotlin", "Compose for TV"],
    image: "/work/shamash.webp",
    video: "/work/shamash",
    repo: "https://github.com/mamer12/shamash",
  },
];

/* -------------------------------------------------------------------------
   Education, and Anthropic Academy: badges and completed courses, not professional certifications
   ---------------------------------------------------------------------- */

export const graduated = "2021";

export interface Learning {
  readonly name: string;
  /** ISO date the badge was issued. A completed course without a badge has none. */
  readonly issued?: string;
  /** Public page of the badge. Shown as plain text while there is none. */
  readonly url?: string;
}

export const academy = {
  name: "Anthropic Academy",
  badges: [
    { name: "Claude 101", issued: "2026-12-09" },
    { name: "Building effective human-agent teams (beta)", issued: "2026-09-14" },
    { name: "AI Fluency: Framework and foundations", issued: "2026-09-14" },
  ] as readonly Learning[],
  courses: [{ name: "The AI-native SDLC playbook" }] as readonly Learning[],
} as const;

/* -------------------------------------------------------------------------
   Navigation: every scene but the poem
   ---------------------------------------------------------------------- */

export const navSections = ["career", "numbers", "ai", "skills", "projects", "experience", "contact"] as const;
