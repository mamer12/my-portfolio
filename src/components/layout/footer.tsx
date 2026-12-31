import { copyFor, pathFor, type Lang } from "@/lib/i18n";
import { LanguageLink } from "./language-link";

/** The ways to reach Mustafa are in the contact panel, so they are not repeated here. */
export function Footer({ lang }: { readonly lang: Lang }) {
  const { cv, person, ui } = copyFor(lang);
  return (
    <footer className="footer">
      <div className="grid">
        <p className="footer-note">
          © {new Date().getFullYear()} {person.name}. {ui.footer.note}
        </p>
        <nav aria-label={ui.footer.label} className="footer-links">
          <a className="link" href={pathFor(lang, "/cv")}>{cv.title}</a>
          <a className="link" href={pathFor(lang, "/privacy")}>{ui.footer.privacy}</a>
          <LanguageLink lang={lang} className="link" />
          <a className="link" href="#top">{ui.footer.top}</a>
        </nav>
      </div>
    </footer>
  );
}
