import type { ReactNode } from "react";
import { copyFor, type Lang } from "@/lib/i18n";
import type { Where } from "@/lib/story";
import { Bidi } from "./bidi";
import { Clauses } from "./clauses";
import { Letters } from "./letters";

/** Where a scene is. The detail is read aloud everywhere and shown where there is room. */
export function Place({ where, lang }: { readonly where: Where; readonly lang: Lang }) {
  return (
    <p className="scene-where">
      <span>{where.name}</span>
      <span className="where-detail">{copyFor(lang).comma}{where.detail}</span>
    </p>
  );
}

interface PassageProps {
  readonly lang: Lang;
  readonly title: string;
  readonly text: string;
  readonly on: boolean;
  /** Who and when: under the headline, in gold. */
  readonly when?: string;
  readonly figure?: string;
  readonly note?: string;
  readonly where?: Where;
  /** The page's first passage: its headline is the page's title and is revealed piece by piece. */
  readonly opening?: boolean;
  readonly children?: ReactNode;
}

function Headline({ title, figure, opening, lang }: Pick<PassageProps, "title" | "figure" | "opening" | "lang">) {
  const arabic = lang === "ar";
  if (opening) return <h1 aria-label={title}>{arabic ? <Clauses text={title} opening /> : <Letters text={title} />}</h1>;
  if (!figure) return <h2>{arabic ? <Clauses text={title} /> : title}</h2>;
  const at = title.indexOf(figure);
  return <h2>{title.slice(0, at)}<span className="figure">{figure}</span>{title.slice(at + figure.length)}</h2>;
}

/** "I" never ends a line. */
const bind = (text: string): string => text.replace(/\bI /g, "I\u00a0");

/** The one shape of text on the site: a headline, who and when, a short text, then what can be done. */
export function Passage({ lang, title, text, on, when, figure, note, where, opening, children }: PassageProps) {
  return (
    <article className="beat" data-on={on}>
      <Headline title={title} figure={figure} opening={opening} lang={lang} />
      <div className="beat-body">
        {when ? <p className="beat-when"><Bidi text={when} /></p> : null}
        <p className="beat-text"><Bidi text={bind(text)} /></p>
        {note ? <p className="beat-note"><Bidi text={note} /></p> : null}
        {children ? <div className="beat-links">{children}</div> : null}
      </div>
      {where ? <Place where={where} lang={lang} /> : null}
    </article>
  );
}
