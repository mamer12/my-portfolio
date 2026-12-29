import type { CSSProperties } from "react";
import { site } from "@/lib/content";
import { mailReady } from "@/lib/mail";
import { copyFor, pathFor, type Lang } from "@/lib/i18n";
import { CopyEmail } from "@/components/ui/copy-email";
import { KeepClear } from "@/components/ui/keep-clear";
import { Place } from "@/components/ui/passage";
import { TextLink } from "@/components/ui/text-link";
import { ContactForm } from "./contact-form";
import { Still } from "./scene";

const mail = `mailto:${site.email}`;

export function Contact({ lang }: { readonly lang: Lang }) {
  const { evening, form, ui } = copyFor(lang);
  return (
    <section id="contact" className="scene scene-contact" data-place="evening" style={{ "--beats": 1.6 } as CSSProperties} aria-labelledby="contact-title">
      <div className="scene-pin">
        <Still place="evening" />
        <div className="grid scene-grid">
          <div className="beat" data-on>
            <h2 id="contact-title">{evening.title}</h2>
            <p className="beat-text">{evening.text}</p>
            <div className="panel">
              <KeepClear />
              {mailReady ? <ContactForm copy={form} privacyHref={pathFor(lang, "/privacy")} /> : null}
              {mailReady ? <noscript><style>{".contact-form{display:none}"}</style></noscript> : <a className="button" href={mail}>{form.write}</a>}
              <div className="direct" role="group" aria-label={form.direct}>
                <p className="direct-email">
                  <TextLink lang={lang} href={mail}><bdi dir="ltr">{site.email}</bdi></TextLink>
                  <CopyEmail words={form.copy} label={form.copyLabel} />
                </p>
                <p className="direct-links">
                  <TextLink lang={lang} href={`tel:${site.phoneHref}`}><bdi dir="ltr">{site.phone}</bdi></TextLink>
                  <TextLink lang={lang} href={site.socials.linkedin}><bdi dir="ltr">LinkedIn</bdi></TextLink>
                  <TextLink lang={lang} href={site.socials.github}><bdi dir="ltr">GitHub</bdi></TextLink>
                  <TextLink lang={lang} href={site.resumeUrl[lang]} download icon="down">{ui.resume}</TextLink>
                </p>
              </div>
            </div>
          </div>
        </div>
        <Place where={evening.where} lang={lang} />
      </div>
    </section>
  );
}
