/**
 * The scenes. Each is a real place in Iraqi history and carries a real part of the work.
 * Their words are in lib/i18n; the code that draws them is in components/three/places, and counts the passages.
 */
import type { Lang } from "./i18n/langs";
import { stageWords } from "./i18n/stage";
import { site } from "./content";

/** The place a scene shows. A phone has room for the name only. */
export interface Where {
  readonly name: string;
  readonly detail: string;
}

export interface Beat {
  readonly title: string;
  /** The part of the title that is a figure, set large. */
  readonly figure?: string;
  readonly text: string;
  readonly when?: string;
  /** One quiet line under the text. */
  readonly note?: string;
  readonly links?: Partial<Readonly<Record<LinkId, string>>>;
}

export interface SceneCopy {
  readonly title: string;
  readonly where: Where;
  readonly beats: readonly Beat[];
}

/** The place each written scene shows. */
export const PLACES = { career: "gate", numbers: "archive", ai: "wisdom", skills: "stone" } as const;
export type SceneId = keyof typeof PLACES;

interface BeatLink {
  readonly href: (lang: Lang) => string;
  readonly button?: boolean;
  readonly download?: boolean;
}

export type LinkId = "contact" | "experience" | "resume";

/** Where the links under a passage lead. Shown in this order. */
export const LINKS: Readonly<Record<LinkId, BeatLink>> = {
  contact: { href: () => "#contact", button: true },
  experience: { href: () => "#experience" },
  resume: { href: (lang) => site.resumeUrl[lang], download: true },
};

/** For the 3D gate: the names under the panels, in the language of the page. */
export const career = {
  get beats(): readonly { readonly label: string }[] {
    return stageWords().plates.map((label) => ({ label }));
  },
};

/** Fired on window when a message has been sent, so a boat can carry it away. */
export const LETTER = "lettersent";
