import type { CSSProperties } from "react";
import { graduated, roles, site } from "@/lib/content";
import { copyFor, type Lang } from "@/lib/i18n";
import { Bidi } from "@/components/ui/bidi";
import { Passage } from "@/components/ui/passage";
import { Sheet } from "@/components/ui/sheet";
import { TextLink } from "@/components/ui/text-link";
import { Still } from "./scene";

function Details({ role, lang }: { readonly role: (typeof roles)[number]; readonly lang: Lang }) {
  const { comma, roles: words, ui, voyage } = copyFor(lang);
  const { company, title, period, terms, highlights } = words[role.id];
  return (
    <Sheet label={voyage.open} shut={ui.sheet.close} title={company} meta={`${title}${comma}${period}`}>
      <p className="soft">{terms}</p>
      <ul className="points">
        {highlights.map((line) => <li key={line}><Bidi text={line} /></li>)}
      </ul>
      <p className="soft"><Bidi text={`${ui.projects.built} ${role.stack.join(comma)}.`} /></p>
    </Sheet>
  );
}

/** Down the rivers of Iraq: one landmark for each job, and Baghdad at the end. */
export function Experience({ lang }: { readonly lang: Lang }) {
  const { comma, education, roles: words, ui, voyage } = copyFor(lang);
  return (
    <section id="experience" className="scene" data-place="voyage" style={{ "--beats": roles.length + 1 } as CSSProperties} aria-label={voyage.title}>
      <div className="scene-pin">
        <Still place="voyage" />
        <div className="grid scene-grid">
          {roles.map((role, i) => {
            const { short, title, period, summary, where } = words[role.id];
            return (
              <Passage key={role.id} lang={lang} title={short} when={`${title}${comma}${period}`} text={summary} where={where} on={i === 0}>
                <Details role={role} lang={lang} />
              </Passage>
            );
          })}
          <Passage
            lang={lang}
            title={voyage.school.title}
            when={`${education.school}${comma}${graduated}`}
            text={`${education.degree}. ${voyage.school.languages}`}
            where={voyage.school.where}
            on={false}
          >
            <TextLink lang={lang} href={site.resumeUrl[lang]} download icon="down">{ui.resume}</TextLink>
          </Passage>
        </div>
      </div>
    </section>
  );
}
