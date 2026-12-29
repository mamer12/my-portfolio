import type { CSSProperties } from "react";
import { copyFor, type Lang } from "@/lib/i18n";
import { Still } from "./scene";

/** The Arabic page shows the verse as al-Mutanabbi wrote it; the English one translates it and has the original read aloud. */
export function Poem({ lang }: { readonly lang: Lang }) {
  const { poem } = copyFor(lang);
  return (
    <section id="poem" className="scene scene-poem" data-place="verse" style={{ "--beats": 1.8 } as CSSProperties} aria-label={poem.title}>
      <div className="scene-pin">
        <Still place="verse" />
        <div className="grid scene-grid">
          <blockquote className="beat" data-on>
            {lang === "ar" ? null : <p lang="ar" dir="rtl" className="sr-only">{copyFor("ar").poem.lines.join("، ")}</p>}
            <p className="verse">
              {poem.lines.map((line) => <span key={line}>{line} </span>)}
            </p>
            <footer className="beat-when">{poem.by}</footer>
          </blockquote>
        </div>
      </div>
    </section>
  );
}
