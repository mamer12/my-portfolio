import { academy, graduated, projects, roles, site, type Learning } from "@/lib/content";
import { LOCALE, copyFor, type Lang } from "@/lib/i18n";
import { Bidi } from "@/components/ui/bidi";

const bare = (url: string): string => url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

function Course({ name, issued, url, lang }: Learning & { readonly lang: Lang }) {
  const { cv } = copyFor(lang);
  const day = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const [before, after] = cv.badge.split("{date}");
  const label = <bdi dir="ltr">{name}</bdi>;
  return (
    <li className="cv-row">
      {url ? <a href={url}>{label}</a> : <span>{label}</span>}
      <span className="cv-soft">
        {issued ? <>{before}<time dateTime={issued}>{day.format(new Date(issued))}</time>{after}</> : cv.course}
      </span>
    </li>
  );
}

/** Source of the résumé PDFs. scripts/build-cv.mjs prints this page in each language. */
export function Cv({ lang }: { readonly lang: Lang }) {
  const { comma, cv, education, person, projects: made, roles: words, stack } = copyFor(lang);
  return (
    <div className="cv">
      <h1>{person.name}</h1>
      <p className="cv-role">{person.role}</p>
      <p className="cv-soft">
        <span className="cv-item">{person.location}</span>
        {[site.email, site.phone, bare(site.url), bare(site.socials.github), bare(site.socials.linkedin)].map((item) => (
          <span key={item} className="cv-item"><bdi dir="ltr">{item}</bdi></span>
        ))}
      </p>

      <h2>{cv.profile}</h2>
      <p><Bidi text={person.summary} /></p>

      <h2>{cv.experience}</h2>
      {roles.map(({ id }) => {
        const { title, company, period, terms, highlights } = words[id];
        return (
          <article key={id}>
            <div className="cv-row">
              <h3><Bidi text={`${title}${comma}${company}`} /></h3>
              <p className="cv-soft">{period}</p>
            </div>
            <p className="cv-soft">{terms}</p>
            <ul>{highlights.map((line) => <li key={line}><Bidi text={line} /></li>)}</ul>
          </article>
        );
      })}

      <h2>{cv.projects}</h2>
      <ul>
        {projects.map((project) => (
          <li key={project.id}>
            <strong>{project.title}</strong> (<Bidi text={project.stack.join(comma)} />). <Bidi text={made[project.id].summary} /> <bdi dir="ltr">{bare(project.repo)}</bdi>
          </li>
        ))}
      </ul>

      <h2>{cv.skills}</h2>
      {Object.values(stack).map(({ label, items }) => (
        <p key={label}><strong>{label}:</strong> <Bidi text={items.join(comma)} /></p>
      ))}

      <h2><Bidi text={cv.academy} /></h2>
      <ul className="cv-plain">
        {[...academy.badges, ...academy.courses].map((learning) => <Course key={learning.name} lang={lang} {...learning} />)}
      </ul>

      <h2>{cv.education}</h2>
      <p>{education.degree}{comma}{education.school}{comma}{graduated}</p>
      <p>{education.languages}</p>
    </div>
  );
}
