import type { CSSProperties } from "react";
import { copyFor, type Lang } from "@/lib/i18n";
import { LINKS, PLACES, type Beat, type LinkId, type SceneCopy, type SceneId } from "@/lib/story";
import { Icon } from "@/components/ui/icon";
import { Passage, Place } from "@/components/ui/passage";
import { Rosette } from "@/components/ui/rosette";
import { TextLink } from "@/components/ui/text-link";

/** The picture used without 3D. Hidden while the 3D scene runs, and then never fetched: a lazy picture that is not shown stays where it is. */
export function Still({ place, first = false }: { readonly place: string; readonly first?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="scene-still"
      src={`/art/still-${place}.webp`}
      srcSet={`/art/still-${place}-s.webp 1000w, /art/still-${place}.webp 1600w`}
      sizes="100vw"
      alt=""
      width={1600}
      height={1000}
      loading="lazy"
      fetchPriority={first ? "high" : undefined}
    />
  );
}

const LINK_IDS = Object.keys(LINKS) as readonly LinkId[];

function Links({ links, lang }: { readonly links: NonNullable<Beat["links"]>; readonly lang: Lang }) {
  return LINK_IDS.map((id) => {
    const label = links[id];
    if (!label) return null;
    const { href, button, download } = LINKS[id];
    return button ? (
      <a key={id} className="button" href={href(lang)}>
        <Rosette />
        {label}
        <Icon name="arrow" />
      </a>
    ) : (
      <TextLink key={id} lang={lang} href={href(lang)} download={download} icon={download ? "down" : "arrow"}>{label}</TextLink>
    );
  });
}

interface SceneProps {
  readonly id: SceneId;
  readonly lang: Lang;
  readonly first?: boolean;
}

/** A pinned scene: one passage at a time, driven by the scroll. Without 3D, an illustrated list. */
export function Scene({ id, lang, first = false }: SceneProps) {
  const { title: name, where, beats }: SceneCopy = copyFor(lang).scenes[id];
  return (
    <section
      id={id}
      className={first ? "scene scene-first" : "scene"}
      data-place={PLACES[id]}
      style={{ "--beats": beats.length } as CSSProperties}
      aria-label={name}
    >
      <div className="scene-pin">
        <Still place={PLACES[id]} first={first} />
        <div className="grid scene-grid">
          {beats.map(({ title, figure, when, text, note, links }, i) => (
            <Passage key={title} lang={lang} title={title} figure={figure} when={when} text={text} note={note} on={i === 0} opening={first && i === 0}>
              {links ? <Links links={links} lang={lang} /> : null}
            </Passage>
          ))}
        </div>
        <Place where={where} lang={lang} />
      </div>
    </section>
  );
}
