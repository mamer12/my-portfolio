import { Fragment } from "react";
import { site } from "@/lib/content";
import { copyFor, type Lang } from "@/lib/i18n";
import { Bidi } from "@/components/ui/bidi";

function Words({ text }: { readonly text: string }) {
  return text.split("{email}").map((part, i) => (
    <Fragment key={part}>
      {i > 0 ? <a href={`mailto:${site.email}`} dir="ltr">{site.email}</a> : null}
      <Bidi text={part} />
    </Fragment>
  ));
}

export function Privacy({ lang }: { readonly lang: Lang }) {
  const { privacy } = copyFor(lang);
  return (
    <div className="plain">
      <div className="grid">
        <h1>{privacy.title}</h1>
        <p>{privacy.intro}</p>
        {privacy.parts.map(({ title, text }) => (
          <section key={title}>
            <h2>{title}</h2>
            {text.map((paragraph) => <p key={paragraph}><Words text={paragraph} /></p>)}
          </section>
        ))}
      </div>
    </div>
  );
}
