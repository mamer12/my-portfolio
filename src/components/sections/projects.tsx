import type { CSSProperties } from "react";
import { projects } from "@/lib/content";
import { copyFor, type Lang } from "@/lib/i18n";
import { Bidi } from "@/components/ui/bidi";
import { Passage, Place } from "@/components/ui/passage";
import { Sheet } from "@/components/ui/sheet";
import { TextLink } from "@/components/ui/text-link";
import { Still } from "./scene";

/** A walk down al-Mutanabbi Street. Each project plays in a shop window. */
export function Projects({ lang }: { readonly lang: Lang }) {
  const { comma, projects: words, street, ui } = copyFor(lang);
  return (
    <section id="projects" className="scene" data-place="street" style={{ "--beats": projects.length + 1 } as CSSProperties} aria-label={street.label}>
      <div className="scene-pin">
        <Still place="street" />
        <div className="grid scene-grid">
          <Passage lang={lang} title={street.title} text={street.text} on />
          {projects.map(({ id, title, stack, image, video, repo, article }) => (
            <Passage key={id} lang={lang} title={title} when={stack.join(comma)} text={words[id].summary} on={false}>
              <Sheet label={ui.projects.open} shut={ui.sheet.close} title={title} meta={`${ui.projects.built} ${stack.join(comma)}`} wide>
                {/* a background, not a poster: a poster is fetched at once, also while the details are shut */}
                <video src={`${video}.mp4`} style={{ backgroundImage: `url(${image})` }} aria-label={words[id].imageAlt} controls muted loop playsInline preload="none" />
              </Sheet>
              <TextLink lang={lang} href={repo} icon="arrow"><Bidi text={ui.projects.code} /></TextLink>
              {article ? <TextLink lang={lang} href={article} icon="arrow">{ui.projects.article}</TextLink> : null}
            </Passage>
          ))}
        </div>
        <Place where={street.where} lang={lang} />
      </div>
    </section>
  );
}
