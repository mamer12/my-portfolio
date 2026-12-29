import { site } from "@/lib/content";
import { DIR, copyFor, pathFor, type Lang } from "@/lib/i18n";
import { Icon } from "@/components/ui/icon";
import { TextLink } from "@/components/ui/text-link";

/**
 * The page that is not there: the shelves of Uruk, with one tablet gone. One ready-made page answers every wrong
 * address, so it speaks each language given instead of guessing, and needs no JavaScript.
 */
export function Missing({ langs }: { readonly langs: readonly Lang[] }) {
  return (
    <div className="missing">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="missing-still" src="/art/still-archive.webp" alt="" width={1600} height={1000} />
      <div className="grid">
        {langs.map((lang, i) => {
          const { missing } = copyFor(lang).ui;
          const Title = i === 0 ? "h1" : "h2";
          return (
            <div key={lang} className="missing-words" lang={lang} dir={DIR[lang]}>
              <Title>{missing.title}</Title>
              <p>{missing.text}</p>
              <div className="beat-links">
                {/* a plain link: the first page starts with a script that only a full load runs */}
                <a className="button" href={pathFor(lang, "/")}>{missing.home}<Icon name="arrow" /></a>
                <TextLink lang={lang} href={`mailto:${site.email}`}>{missing.contact}</TextLink>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
