/**
 * Every word of the site, in both languages. English gives the shape; Arabic has to fill all of it,
 * so a missing sentence, passage or label is a type error.
 */
import * as arStory from "./ar/story";
import * as arUi from "./ar/ui";
import * as arWork from "./ar/work";
import * as enStory from "./en/story";
import * as enUi from "./en/ui";
import * as enWork from "./en/work";
import type { Lang } from "./langs";
import type { Shape } from "./shape";

export * from "./langs";

const en = { ...enWork, ...enStory, ...enUi };
export type Copy = { readonly [K in keyof typeof en]: Shape<(typeof en)[K]> };

const COPY: Readonly<Record<Lang, Copy>> = { en, ar: { ...arWork, ...arStory, ...arUi } };

export const copyFor = (lang: Lang): Copy => COPY[lang];
