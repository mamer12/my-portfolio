import type { Lang } from "@/lib/i18n";
import { ar } from "./ar";
import { en } from "./en";
import type { CvCopy } from "./shape";

export * from "./plan";

const COPY: Readonly<Record<Lang, CvCopy>> = { en, ar };
export const cvCopyFor = (lang: Lang): CvCopy => COPY[lang];

/** Arabic without its vowel marks: programs that read a PDF cut words in two at the marks. */
export const unmarked = (text: string): string => text.replace(/[\u064b-\u0652]/g, "");

export interface Piece {
  readonly text: string;
  readonly strong: boolean;
}

/** Cuts a sentence around the first phrase in it that should stand out. */
export function emphasise(text: string, phrases: readonly string[]): readonly Piece[] {
  const phrase = phrases.find((one) => text.includes(one));
  if (!phrase) return [{ text, strong: false }];
  const at = text.indexOf(phrase);
  return [
    { text: text.slice(0, at), strong: false },
    { text: phrase, strong: true },
    { text: text.slice(at + phrase.length), strong: false },
  ].filter((piece) => piece.text !== "");
}
